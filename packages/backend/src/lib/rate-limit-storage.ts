import type {
  BetterAuthRateLimitRule,
  BetterAuthRateLimitStorage,
} from '@better-auth/core'
import type { Redis } from 'ioredis'

import { LRUMap } from '@rblocks/core/internal/utils/lru-map.js'
import { createOutageLog } from '@rblocks/core/logger'

import { createRedis } from './redis.js'

const KEY_PREFIX = 'rblocks:rate-limit:'
const FALLBACK_KEYS = 10_000

const COUNT_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
local remaining = redis.call('PTTL', KEYS[1])
if remaining < 0 then
  remaining = tonumber(ARGV[1]) * 1000
  redis.call('PEXPIRE', KEYS[1], remaining)
end
return {count, math.ceil(remaining / 1000)}
`

function decide(count: number, max: number, retryAfter: number) {
  return count <= max
    ? { allowed: true, retryAfter: null }
    : { allowed: false, retryAfter }
}

function memoryWindows() {
  const windows = new LRUMap<string, { count: number; resetAt: number }>(
    FALLBACK_KEYS,
  )
  return (key: string, { window, max }: BetterAuthRateLimitRule) => {
    const now = Date.now()
    const current = windows.get(key)
    const entry =
      current && current.resetAt > now
        ? current
        : { count: 0, resetAt: now + window * 1000 }
    entry.count += 1
    windows.set(key, entry)
    return decide(entry.count, max, Math.ceil((entry.resetAt - now) / 1000))
  }
}

async function countInRedis(
  redis: Redis,
  key: string,
  { window, max }: BetterAuthRateLimitRule,
) {
  const [count, ttl] = (await redis.eval(
    COUNT_SCRIPT,
    1,
    KEY_PREFIX + key,
    window,
  )) as [number, number]
  return decide(count, max, ttl)
}

/**
 * Counts auth requests per fixed window in Redis, so every backend instance
 * enforces the same limit. While Redis is unreachable each instance counts
 * on its own instead of letting every request through.
 */
export function createRateLimitStorage(url: string) {
  const redis = createRedis(url, 'rate-limit', {
    enableOfflineQueue: false,
    commandTimeout: 500,
  })
  const fallback = memoryWindows()
  const outage = createOutageLog(
    'warn',
    { component: 'auth' },
    'Rate limits fall back to this instance until Redis answers again',
  )
  const storage: BetterAuthRateLimitStorage = {
    async consume(key, rule) {
      try {
        const decision = await countInRedis(redis, key, rule)
        outage.recovered()
        return decision
      } catch (error) {
        outage.failed(error)
        return fallback(key, rule)
      }
    },
  }
  return { storage, client: redis }
}
