import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it, vi } from 'vitest'

import { sharedRedis } from '#cache/redis.js'
import { logger } from '#logger'

import { releaseRollout, ROLLOUT_MS } from './release.js'

const url = process.env['TEST_REDIS_URL'] ?? ''

it('counts no release as settled without a deployment id or Redis', async () => {
  await expect(
    releaseRollout('example.com', { release: '' }).settled(),
  ).resolves.toBe(false)
  const rollout = releaseRollout('example.com', {
    release: 'abc',
    redis: sharedRedis({}),
  })
  await rollout.purged()
  await expect(rollout.settled()).resolves.toBe(false)
})

it('purges when Redis cannot answer', async () => {
  const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  const unreachable = sharedRedis({ BLOCKS_REDIS_URL: 'redis://127.0.0.1:1' })
  const rollout = releaseRollout('example.com', {
    release: 'abc',
    redis: unreachable,
  })
  await expect(rollout.settled()).resolves.toBe(false)
  await expect(rollout.purged()).resolves.toBeUndefined()
  expect(warn).toHaveBeenCalledTimes(2)
  ;(await unreachable)?.disconnect()
  vi.restoreAllMocks()
})

describe.skipIf(!url)('with Redis', () => {
  const redis = sharedRedis({ BLOCKS_REDIS_URL: url })
  const rolloutOf = (site: string, release: string) =>
    releaseRollout(site, { release, redis })
  const backdate = async (site: string) => {
    const client = await redis!
    const since = Date.now() - ROLLOUT_MS - 1000
    await client.hset(`rblocks:cdn:${site}:release`, 'since', since)
  }

  afterAll(async () => {
    await (await redis)?.quit()
  })

  it('purges while a release rolls out and not once it settled', async () => {
    const site = `${randomUUID()}.example.com`
    const rollout = rolloutOf(site, 'first')
    await expect(rollout.settled()).resolves.toBe(false)
    await rollout.purged()
    await expect(rollout.settled()).resolves.toBe(false)
    await backdate(site)
    await rollout.purged()
    await expect(rollout.settled()).resolves.toBe(true)
  })

  it('keeps purging at start until an instance of the release purged the CDN', async () => {
    const site = `${randomUUID()}.example.com`
    await rolloutOf(site, 'first').purged()
    await backdate(site)
    const second = rolloutOf(site, 'second')
    await expect(second.settled()).resolves.toBe(false)
    await backdate(site)
    await expect(second.settled()).resolves.toBe(false)
  })

  it('starts a new rollout when another release takes over, a rollback included', async () => {
    const site = `${randomUUID()}.example.com`
    const [a, b] = [rolloutOf(site, 'a'), rolloutOf(site, 'b')]
    await a.purged()
    await backdate(site)
    await b.purged()
    await expect(b.settled()).resolves.toBe(false)
    await backdate(site)
    await expect(b.settled()).resolves.toBe(true)
    await expect(a.settled()).resolves.toBe(false)
    await a.purged()
    await expect(a.settled()).resolves.toBe(false)
  })
})
