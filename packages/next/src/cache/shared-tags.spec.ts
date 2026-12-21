import { Redis } from 'ioredis'
import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it, vi } from 'vitest'

import { SharedTags, sharedTags } from './shared-tags.js'
import { SITE_TAG } from './site-tag.js'

const url = process.env['TEST_REDIS_URL'] ?? ''

it('shares no tags without Redis, nor while Next.js builds the site', () => {
  expect(sharedTags({})).toBeUndefined()
  expect(
    sharedTags({
      BLOCKS_REDIS_URL: 'redis://127.0.0.1:1',
      NEXT_PHASE: 'phase-production-build',
    }),
  ).toBeUndefined()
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
  const tags = new SharedTags(Promise.resolve(redis as never), 'example.com')
  await tags.follow(vi.fn())
  expect(subscriber.subscribe).toHaveBeenCalledOnce()
  for (const listener of listeners['ready'] ?? []) listener()
  await vi.waitFor(() => {
    expect(subscriber.subscribe).toHaveBeenCalledTimes(2)
  })
})

describe.skipIf(!url)('SharedTags', () => {
  const clients: Redis[] = []
  const connect = () => {
    const client = new Redis(url)
    clients.push(client)
    return Promise.resolve(client)
  }

  afterAll(() => {
    for (const client of clients) client.disconnect()
  })

  async function instances() {
    const site = `${randomUUID()}.example.com`
    const pair = [0, 1].map(() => ({
      tags: new SharedTags(connect(), site),
      expire: vi.fn(async () => {}),
    }))
    await Promise.all(pair.map(({ tags, expire }) => tags.follow(expire)))
    await Promise.all(pair.map(({ tags }) => tags.sync()))
    return { site, pair: pair as [(typeof pair)[0], (typeof pair)[0]] }
  }

  it('applies a revalidation of one instance to the others, with its durations', async () => {
    const { pair } = await instances()
    const [first, second] = pair
    await first.tags.publish(['page:/'], { expire: 0 })
    await first.tags.publish(['symbol:header'])
    await first.tags.publish(['layout:/'], {})
    await vi.waitFor(() => {
      expect(second.expire).toHaveBeenCalledTimes(3)
    })
    expect(second.expire.mock.calls).toEqual([
      [['page:/'], { expire: 0 }],
      [['symbol:header'], undefined],
      [['layout:/'], {}],
    ])
    await first.tags.sync()
    expect(first.expire).not.toHaveBeenCalled()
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
