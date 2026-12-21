import type { CloudflareZone } from '#cdn/env.js'

import { encodeCacheTag } from '#cdn/tags.js'

/** How many purge requests Cloudflare accepts at once and how fast it accepts another, by plan. The limit holds for the whole account. */
export const PURGE_RATES = {
  free: { burst: 25, refillMs: 12_000 },
  pro: { burst: 25, refillMs: 200 },
  business: { burst: 50, refillMs: 100 },
  enterprise: { burst: 500, refillMs: 20 },
} as const

export const TAGS_PER_REQUEST = 100
export const COLLECT_MS = 250
export const TRAIL_MS = 10_000

/** The tag that purges every page of the zone's site, and the pace the zone's plan allows. */
export const purgeLimits = (zone: CloudflareZone) => ({
  siteTag: encodeCacheTag(zone.site, zone.siteTag),
  rate: PURGE_RATES[zone.plan ?? 'free'],
})

/** Purge requests that are due now, and in how many milliseconds more fall due; undefined while none wait. */
export interface PurgeBatch {
  requests: string[][]
  nextMs?: number
}

/** Tags waiting for a purge, released at the pace Cloudflare accepts them, or as one purge of the whole site when that pace falls behind. `retry` puts tags back, returns the budget of the `unsent` requests it handed out but that were never sent, and holds every purge for `delayMs`; `spend` counts a purge sent around the queue. */
export interface PurgeQueue {
  add(tags: string[]): Promise<void>
  take(): Promise<PurgeBatch>
  retry(tags: string[], delayMs: number, unsent: number): Promise<void>
  spend(): Promise<void>
}
