import { logRedisConnection } from '@rblocks/core/logger'
import { Redis, type RedisOptions } from 'ioredis'

export function createRedis(
  url: string,
  purpose: string,
  options: RedisOptions = {},
) {
  const client = new Redis(url, options)
  logRedisConnection(client, { component: 'redis', purpose })
  return client
}
