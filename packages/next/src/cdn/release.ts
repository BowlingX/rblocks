import type { Redis } from 'ioredis'

import { logger } from '@rblocks/core/logger'
import { withSpan } from '@rblocks/core/observability'

import { luaScript, NOW_MS, sharedRedis } from '#cache/redis.js'

/** How long after a release took over a site its instances may still be starting as part of the rollout. */
export const ROLLOUT_MS = 15 * 60_000

const currentFor = luaScript<number>(`${NOW_MS}
if redis.call('HGET', KEYS[1], 'id') ~= ARGV[1] then
  redis.call('HSET', KEYS[1], 'id', ARGV[1], 'since', now)
end
return now - tonumber(redis.call('HGET', KEYS[1], 'since'))
`)

/** Whether `release` took over `site` longer ago than a rollout lasts, so the CDN was purged for it then. A switch to another release, a rollback included, starts a new rollout. False without a deployment id or Redis, and when Redis fails. */
export async function releaseSettled(
  site: string,
  {
    release = process.env['NEXT_DEPLOYMENT_ID'],
    redis = sharedRedis(),
  }: { release?: string; redis?: Promise<Redis> } = {},
) {
  if (!release || !redis) return false
  try {
    const key = `rblocks:cdn:${site}:release`
    const attributes = {
      'rblocks.cdn.site': site,
      'rblocks.cdn.release': release,
    }
    return await withSpan('rblocks.cdn.release', attributes, async (span) => {
      const currentMs = await currentFor(await redis, [key], [release])
      span.setAttribute('rblocks.cdn.release.current_ms', currentMs)
      return currentMs > ROLLOUT_MS
    })
  } catch (error) {
    logger.warn(
      { err: error },
      'Reading the current release from Redis failed; purging the CDN at start',
    )
    return false
  }
}
