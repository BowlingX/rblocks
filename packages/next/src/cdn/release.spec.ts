import { logger } from '@rblocks/core/logger'
import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it, vi } from 'vitest'

import { sharedRedis } from '#cache/redis.js'

import { releaseSettled, ROLLOUT_MS } from './release.js'

const url = process.env['TEST_REDIS_URL'] ?? ''

it('counts no release as settled without a deployment id or Redis', async () => {
  await expect(releaseSettled('example.com', { release: '' })).resolves.toBe(
    false,
  )
  const redis = sharedRedis({})
  await expect(
    releaseSettled('example.com', { release: 'abc', redis }),
  ).resolves.toBe(false)
})

it('purges when Redis cannot answer', async () => {
  const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  const unreachable = sharedRedis({ BLOCKS_REDIS_URL: 'redis://127.0.0.1:1' })
  await expect(
    releaseSettled('example.com', { release: 'abc', redis: unreachable }),
  ).resolves.toBe(false)
  expect(warn).toHaveBeenCalledOnce()
  ;(await unreachable)?.disconnect()
  vi.restoreAllMocks()
})

describe.skipIf(!url)('with Redis', () => {
  const redis = sharedRedis({ BLOCKS_REDIS_URL: url })
  const settled = (site: string, release: string) =>
    releaseSettled(site, { release, redis })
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
    await expect(settled(site, 'first')).resolves.toBe(false)
    await expect(settled(site, 'first')).resolves.toBe(false)
    await backdate(site)
    await expect(settled(site, 'first')).resolves.toBe(true)
  })

  it('starts a new rollout when another release takes over, a rollback included', async () => {
    const site = `${randomUUID()}.example.com`
    await settled(site, 'first')
    await backdate(site)
    await expect(settled(site, 'second')).resolves.toBe(false)
    await backdate(site)
    await expect(settled(site, 'first')).resolves.toBe(false)
  })
})
