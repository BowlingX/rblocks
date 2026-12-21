import type { Redis } from 'ioredis'

import { luaScript, NOW_MS, sharedRedis } from '#cache/redis.js'
import { logger } from '#logger'
import { withSpan } from '#observability'

/** How long after a release first purged the CDN its instances may still be starting as part of the rollout. */
export const ROLLOUT_MS = 15 * 60_000

const CURRENT_MS = luaScript<number>(`${NOW_MS}
if redis.call('HGET', KEYS[1], 'id') ~= ARGV[1] then return -1 end
return now - tonumber(redis.call('HGET', KEYS[1], 'since'))
`)

const TAKE_OVER = luaScript<null>(`${NOW_MS}
if redis.call('HGET', KEYS[1], 'id') ~= ARGV[1] then
  redis.call('HSET', KEYS[1], 'id', ARGV[1], 'since', now)
end
return nil
`)

/** A release's rollout on a site, as the site's instances track it in Redis. */
export interface ReleaseRollout {
  /** Whether the release first purged the CDN longer ago than a rollout lasts, so an instance that starts now need not purge it again. False without a deployment id or Redis, and when Redis fails. */
  settled(): Promise<boolean>
  /** Records that an instance of the release purged the CDN. The first record of a release starts its rollout; a switch to another release, a rollback included, starts a new one. */
  purged(): Promise<void>
}

/** The rollout of `release` on `site`. */
export function releaseRollout(
  site: string,
  {
    release,
    redis = sharedRedis(),
  }: { release: string | undefined; redis?: Promise<Redis> },
): ReleaseRollout {
  const key = `rblocks:cdn:${site}:release`
  const attributes = {
    'rblocks.cdn.site': site,
    'rblocks.cdn.release': release,
  }
  return {
    async settled() {
      if (!release || !redis) return false
      try {
        return await withSpan(
          'rblocks.cdn.release',
          attributes,
          async (span) => {
            const currentMs = await CURRENT_MS(await redis, [key], [release])
            span.setAttribute('rblocks.cdn.release.current_ms', currentMs)
            return currentMs > ROLLOUT_MS
          },
        )
      } catch (error) {
        logger.warn(
          { err: error },
          'Reading the current release from Redis failed; purging the CDN at start',
        )
        return false
      }
    },
    async purged() {
      if (!release || !redis) return
      try {
        await TAKE_OVER(await redis, [key], [release])
      } catch (error) {
        logger.warn(
          { err: error },
          'Recording in Redis that this release purged the CDN failed; its next instances purge it at start again',
        )
      }
    },
  }
}
