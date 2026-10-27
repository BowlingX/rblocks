import { logger } from '@rblocks/core/logger'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { afterEach, describe, expect, test, vi } from 'vitest'

import { createRateLimitStorage } from '#lib/rate-limit-storage.js'

const url = process.env['TEST_REDIS_URL']
const rule = { window: 10, max: 2 }

const opened: ReturnType<typeof createRateLimitStorage>[] = []

function storage(target: string) {
  const created = createRateLimitStorage(target)
  opened.push(created)
  return created
}

async function connected(target: string) {
  const created = storage(target)
  if (created.client.status !== 'ready') await once(created.client, 'ready')
  return created.storage
}

afterEach(() => {
  for (const { client } of opened.splice(0)) client.disconnect()
  vi.restoreAllMocks()
})

describe.skipIf(!url)('with Redis', () => {
  test('instances share one limit', async () => {
    const key = `test-${randomUUID()}`
    const [first, second] = await Promise.all([
      connected(url!),
      connected(url!),
    ])

    await expect(first.consume(key, rule)).resolves.toEqual({
      allowed: true,
      retryAfter: null,
    })
    await expect(second.consume(key, rule)).resolves.toMatchObject({
      allowed: true,
    })
    const denied = await first.consume(key, rule)

    expect(denied.allowed).toBe(false)
    expect(denied.retryAfter).toBeGreaterThan(0)
    expect(denied.retryAfter).toBeLessThanOrEqual(rule.window)
  })
})

test('counts on the instance while Redis is unreachable', async () => {
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {})
  const unreachable = storage('redis://127.0.0.1:1').storage
  const key = `test-${randomUUID()}`

  const decisions = [
    await unreachable.consume(key, rule),
    await unreachable.consume(key, rule),
    await unreachable.consume(key, rule),
  ]

  expect(decisions.map((decision) => decision.allowed)).toEqual([
    true,
    true,
    false,
  ])
  expect(warn).toHaveBeenCalledTimes(1)
})
