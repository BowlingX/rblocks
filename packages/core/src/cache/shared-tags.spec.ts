import { Redis } from 'ioredis'
import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it, vi } from 'vitest'

import { SharedTags, sharedTags } from './shared-tags.js'

const url = process.env['TEST_REDIS_URL'] ?? ''
const SITE_TAG = 'site'

it('shares no tags without Redis', () => {
  expect(sharedTags(undefined, SITE_TAG, {})).toBeUndefined()
})

it('subscribes again once Redis answers after the first subscribe failed', async () => {
  const listeners: Partial<Record<string, (() => void)[]>> = {}
  const subscriber = {
    on: (event: string, listener: () => void) => {
      listeners[event] = [...(listeners[event] ?? []), listener]
    },
    subscribe: vi
      .fn()
      .mockRejectedValueOnce(new Error('connection lost'))
      .mockResolvedValue(1),
  }
  const redis = {
    duplicate: () => subscriber,
    evalsha: vi.fn().mockRejectedValue(new Error('connection lost')),
  }
  const tags = new SharedTags(
    Promise.resolve(redis as never),
    'example.com',
    SITE_TAG,
  )
  await tags.follow(vi.fn())
  expect(subscriber.subscribe).toHaveBeenCalledOnce()
  for (const listener of listeners['ready'] ?? []) listener()
  await vi.waitFor(() => {
    expect(subscriber.subscribe).toHaveBeenCalledTimes(2)
  })
})

describe.skipIf(!url)('SharedTags', () => {
  const clients: Redis[] = []
  const client = () => {
    const redis = new Redis(url)
    clients.push(redis)
    return redis
  }
  const connect = () => Promise.resolve(client())
  const failOnce = (redis: Redis) =>
    vi
      .spyOn(redis, 'evalsha')
      .mockRejectedValueOnce(new Error('Command timed out'))

  afterAll(() => {
    for (const client of clients) client.disconnect()
  })

  async function instances() {
    const site = `${randomUUID()}.example.com`
    const pair = [0, 1].map(() => {
      const redis = client()
      return {
        redis,
        tags: new SharedTags(Promise.resolve(redis), site, SITE_TAG),
        expire: vi.fn(async () => {}),
      }
    })
    await Promise.all(pair.map(({ tags, expire }) => tags.follow(expire)))
    await Promise.all(pair.map(({ tags }) => tags.sync()))
    return { site, pair: pair as [(typeof pair)[0], (typeof pair)[0]] }
  }

  it('applies a revalidation of one instance to the others, with its durations', async () => {
    const { pair } = await instances()
    const [first, second] = pair
    const revalidate = async (
      tags: string[],
      durations?: { expire?: number },
    ) => {
      await first.tags.publish(tags, durations)
      await vi.waitFor(() => {
        expect(second.expire.mock.lastCall).toEqual([tags, durations])
      })
    }
    await revalidate(['page:/'], { expire: 0 })
    await revalidate(['symbol:header'])
    await revalidate(['layout:/'], {})
    expect(second.expire).toHaveBeenCalledTimes(3)
    await first.tags.sync()
    expect(first.expire).not.toHaveBeenCalled()
  })

  it('syncs again after a sync failed, without waiting for another revalidation', async () => {
    const { pair } = await instances()
    const [first, second] = pair
    failOnce(second.redis)
    await first.tags.publish(['page:/'])
    await vi.waitFor(
      () => {
        expect(second.expire.mock.calls).toEqual([[['page:/'], undefined]])
      },
      { timeout: 5000 },
    )
  })

  it('expires everything on its first sync when it could not sync since it began following', async () => {
    const { site, pair } = await instances()
    await pair[0].tags.publish(['page:/'])
    const redis = client()
    failOnce(redis)
    const late = new SharedTags(Promise.resolve(redis), site, SITE_TAG)
    const expire = vi.fn(async () => {})
    await late.follow(expire)
    await vi.waitFor(
      () => {
        expect(expire.mock.calls).toEqual([[[SITE_TAG], undefined]])
      },
      { timeout: 5000 },
    )
  })

  it("applies another instance's revalidation of a tag that it shared again itself before syncing", async () => {
    const { pair } = await instances()
    const [first, second] = pair
    const held = Promise.withResolvers<void>()
    second.expire.mockImplementationOnce(() => held.promise)
    await first.tags.publish(['held'])
    await vi.waitFor(() => {
      expect(second.expire).toHaveBeenCalledOnce()
    })
    await first.tags.publish(['page:/'], { expire: 0 })
    await second.tags.publish(['page:/'])
    held.resolve()
    await vi.waitFor(() => {
      expect(second.expire.mock.lastCall).toEqual([['page:/'], undefined])
    })
  })

  it('expires a tag that another instance expired and then marked stale before this one synced', async () => {
    const { pair } = await instances()
    const [first, second] = pair
    const held = Promise.withResolvers<void>()
    second.expire.mockImplementationOnce(() => held.promise)
    await first.tags.publish(['held'])
    await vi.waitFor(() => {
      expect(second.expire).toHaveBeenCalledOnce()
    })
    await first.tags.publish(['page:/'])
    await first.tags.publish(['page:/'], {})
    held.resolve()
    await vi.waitFor(() => {
      expect(second.expire.mock.calls.slice(1)).toEqual([
        [['page:/'], {}],
        [['page:/'], undefined],
      ])
    })
  })

  it('expires everything when revalidations it missed are gone from Redis', async () => {
    const { site, pair } = await instances()
    const [first, second] = pair
    const redis = await connect()
    await redis.set(`rblocks:cache:{${site}}:floor`, 100)
    await first.tags.publish(['page:/'])
    await vi.waitFor(() => {
      expect(second.expire.mock.calls).toContainEqual([[SITE_TAG], undefined])
    })
  })

  it('expires everything when Redis lost the revalidations it shared', async () => {
    const { site, pair } = await instances()
    const [first, second] = pair
    await first.tags.publish(['page:/'])
    await vi.waitFor(() => {
      expect(second.expire).toHaveBeenCalledOnce()
    })
    const redis = await connect()
    await redis.del(`rblocks:cache:{${site}}:epoch`)
    await second.tags.sync()
    expect(second.expire.mock.lastCall).toEqual([[SITE_TAG], undefined])
  })

  it('expires everything once Redis forgot what it shared, even after others published past this instance', async () => {
    const { site, pair } = await instances()
    const [first, second] = pair
    await first.tags.publish(['page:/'])
    await vi.waitFor(() => {
      expect(second.expire).toHaveBeenCalledOnce()
    })
    const redis = await connect()
    const keys = await redis.keys(`rblocks:cache:{${site}}:*`)
    await redis.del(...keys)
    second.expire.mockClear()
    await Promise.all(
      [1, 2, 3].map((index) => first.tags.publish([`page:/${index}`])),
    )
    await second.tags.sync()
    expect(second.expire.mock.calls).toContainEqual([[SITE_TAG], undefined])
  })
})
