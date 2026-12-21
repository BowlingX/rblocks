import type { Redis } from 'ioredis'

import { processShared } from '@rblocks/core/internal/utils/process-shared.js'
import { logRedisConnection } from '@rblocks/core/logger'
import { PHASE_PRODUCTION_BUILD } from 'next/constants.js'
import { createHash } from 'node:crypto'
import * as z from 'zod'

const redisUrl = z.url({ protocol: /^rediss?$/u }).optional()

async function connect(url: string) {
  const { Redis } = await import('ioredis')
  const client = new Redis(url, {
    maxRetriesPerRequest: 1,
    connectTimeout: 2_000,
    commandTimeout: 1_000,
  })
  logRedisConnection(client, { component: 'cache' })
  return client
}

/** The process's connection to `BLOCKS_REDIS_URL`, through which the site's instances share cache state, or undefined without it and while Next.js builds the site. */
export function sharedRedis(
  env: Record<string, string | undefined> = process.env,
) {
  if (env['NEXT_PHASE'] === PHASE_PRODUCTION_BUILD) return
  const url = redisUrl.parse(env['BLOCKS_REDIS_URL'] || undefined)
  return url ? processShared('cache-redis', url, connect) : undefined
}

const isNoScript = (error: unknown) =>
  error instanceof Error && error.message.startsWith('NOSCRIPT')

/** Lua that sets `now` to the Redis server's time in milliseconds, which every instance agrees on. */
export const NOW_MS = `local time = redis.call('TIME')
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)`

/** Runs `lua` by its hash, sending the script itself only when Redis does not know it yet. */
export function luaScript<T>(lua: string) {
  const sha = createHash('sha1').update(lua).digest('hex')
  return async (redis: Redis, keys: string[], args: (string | number)[]) => {
    const params = [keys.length, ...keys, ...args] as const
    try {
      return (await redis.evalsha(sha, ...params)) as T
    } catch (error) {
      if (!isNoScript(error)) throw error
      return (await redis.eval(lua, ...params)) as T
    }
  }
}
