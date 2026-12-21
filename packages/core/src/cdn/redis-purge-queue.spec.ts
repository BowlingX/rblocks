import { Redis } from 'ioredis'
import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it, vi } from 'vitest'

import { logger } from '#logger'

import { purgeLimits } from './purge-queue.js'
import { RedisPurgeQueue } from './redis-purge-queue.js'

const url = process.env['TEST_REDIS_URL'] ?? ''

const zoneOf = () => ({
  zoneId: randomUUID(),
  apiToken: 'token',
  site: 'example.com',
  siteTag: 'site',
})

it('queues on the instance while Redis cannot answer, and looks at the shared queue again later', async () => {
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  const redis = new Redis('redis://127.0.0.1:1', {
    maxRetriesPerRequest: 0,
    lazyConnect: true,
  })
  const queue = new RedisPurgeQueue(Promise.resolve(redis), zoneOf())
  await queue.add(['example.com/a'])
  await expect(queue.take()).resolves.toEqual({
    requests: [['example.com/a']],
    nextMs: 5000,
  })
  expect(logger.warn).toHaveBeenCalledOnce()
  redis.disconnect()
  vi.restoreAllMocks()
})

describe.skipIf(!url)('RedisPurgeQueue', () => {
  const redis = new Redis(url)
  const timing = { collectMs: 0, trailMs: 300 }
  const queueOf = (zone = zoneOf()) =>
    new RedisPurgeQueue(Promise.resolve(redis), zone, timing)

  afterAll(() => {
    redis.disconnect()
  })

  it('purges a tag every instance revalidated once, and once more after a moment', async () => {
    const zone = zoneOf()
    const [first, second] = [queueOf(zone), queueOf(zone)]
    await first.add(['example.com/a'])
    await second.add(['example.com/a'])

    const taken = await first.take()
    expect(taken.requests).toEqual([['example.com/a']])
    expect(taken.nextMs).toBeGreaterThan(200)
    await expect(second.take()).resolves.toMatchObject({ requests: [] })

    await new Promise((resolve) => setTimeout(resolve, 350))
    await expect(second.take()).resolves.toEqual({
      requests: [['example.com/a']],
    })
    await expect(first.take()).resolves.toEqual({ requests: [] })
  })

  it('purges the whole site once the queue outgrows the rate limit the zone shares', async () => {
    const zone = zoneOf()
    const tags = Array.from(
      { length: 2600 },
      (_, index) => `example.com/${index}`,
    )
    await queueOf(zone).add(tags)
    const other = queueOf({ ...zone, site: 'other.example.com' })
    await expect(queueOf(zone).take()).resolves.toMatchObject({
      requests: [[purgeLimits(zone).siteTag]],
    })
    await other.add(['other.example.com/b'])
    await expect(other.take()).resolves.toMatchObject({
      requests: [['other.example.com/b']],
    })
  })

  it('waits for the rate limit once the zone spent its burst, purges of the whole site at start included', async () => {
    const zone = zoneOf()
    const queue = queueOf(zone)
    await queue.spend()
    await queueOf(zone).spend()
    await queue.add(
      Array.from({ length: 2300 }, (_, index) => `example.com/${index}`),
    )
    expect((await queue.take()).requests).toHaveLength(23)
    await queue.add(['example.com/late'])
    const waiting = await queue.take()
    expect(waiting.requests).toEqual([])
    expect(waiting.nextMs).toBeGreaterThan(11_000)
  })

  it('returns the budget of the requests it handed out that were never sent', async () => {
    const queue = queueOf()
    const tags = Array.from(
      { length: 2000 },
      (_, index) => `example.com/tag-${index}`,
    )
    await queue.add(tags)
    await expect(queue.take()).resolves.toMatchObject({
      requests: { length: 20 },
    })
    await queue.retry(tags, 0, 19)
    await expect(queue.take()).resolves.toMatchObject({
      requests: { length: 20 },
    })
  })

  it('holds the purges of every instance after one failed, then puts the failed tags back', async () => {
    const zone = zoneOf()
    const [first, second] = [queueOf(zone), queueOf(zone)]
    await first.retry(['example.com/a'], 200, 0)
    await second.add(['example.com/b'])
    const held = await second.take()
    expect(held.requests).toEqual([])
    expect(held.nextMs).toBeGreaterThan(100)
    await new Promise((resolve) => setTimeout(resolve, 250))
    const { requests } = await second.take()
    expect(requests.flat().toSorted()).toEqual([
      'example.com/a',
      'example.com/b',
    ])
  })
})
