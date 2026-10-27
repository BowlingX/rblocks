import { logger } from '@rblocks/core/logger'
import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it, vi } from 'vitest'

import {
  describeCaptureStore,
  describeOnceStore,
  image,
  newOwner,
} from './__fixtures__/contracts.js'
import { createRedisStores } from './redis.js'

const url = process.env['TEST_REDIS_URL'] ?? ''

describe.skipIf(!url)('Redis stores', () => {
  const instances = [
    createRedisStores(url),
    createRedisStores(url),
    createRedisStores(url),
  ] as const
  const [first, second, third] = instances

  afterAll(async () => {
    await Promise.all(instances.map((stores) => stores.close()))
  })

  describeCaptureStore('Redis', first.captures)
  describeOnceStore('Redis', first.once)

  it('hands an image submitted on one instance to a read waiting on another', async () => {
    const owner = newOwner()
    const id = await first.captures.open(owner)
    const read = second.captures.wait(owner, id, 5_000)
    await expect(third.captures.fulfil(owner, id, { image })).resolves.toBe(
      true,
    )
    await expect(read).resolves.toEqual({ image })
  })

  it('holds a key across instances', async () => {
    const key = `proof-${randomUUID()}`
    await expect(first.once.claim(key, 60_000)).resolves.toBe(true)
    await expect(second.once.claim(key, 60_000)).resolves.toBe(false)
  })

  it('checks keys on the instance while Redis is unreachable', async () => {
    vi.spyOn(logger, 'error').mockImplementation(() => {})
    vi.spyOn(logger, 'warn').mockImplementation(() => {})
    const unreachable = createRedisStores('redis://127.0.0.1:1')
    try {
      await expect(unreachable.once.claim('proof', 60_000)).resolves.toBe(true)
      await expect(unreachable.once.claim('proof', 60_000)).resolves.toBe(false)
    } finally {
      await unreachable.close()
      vi.restoreAllMocks()
    }
  })
})
