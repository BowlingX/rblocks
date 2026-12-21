import type Cloudflare from 'cloudflare'
import type { APIError } from 'cloudflare'

import { processShared } from '@rblocks/core/internal/utils/process-shared.js'
import { retryAfterMsOf } from '@rblocks/core/internal/utils/request-errors.js'
import { logger } from '@rblocks/core/logger'

import type { CloudflareZone } from './env.js'

import { cloudflareClient } from './cloudflare.js'
import { releaseSettled } from './release.js'
import { encodeCacheTag, fitsCacheTag } from './tags.js'

/** The root layout's implicit tag: every page has it, so purging it clears every response the CDN stored. */
export const SITE_TAG = '_N_T_/layout'
const TAGS_PER_REQUEST = 100
const COLLECT_MS = 250
const BURST = 25
const REFILL_MS = 12_000
const FIRST_RETRY_MS = 5000
const MAX_RETRY_MS = 300_000
const DEPLOY_DRAIN_MS = 120_000
const START_TIMEOUT_MS = 5000
const REFUSED =
  'Cloudflare refused the cache purge; check BLOCKS_CLOUDFLARE_ZONE_ID and that the token may purge the zone'

function chunks<T>(items: T[], size: number) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  )
}

function failureOf(error: unknown) {
  const { status = 500, headers } = error as Partial<APIError>
  return {
    refused: status < 500 && status !== 429,
    retryAfterMs: headers ? retryAfterMsOf({ headers }) : null,
  }
}

/** Batches tag purges for a zone within Cloudflare's free-plan rate limit, purging the whole site when the queue outgrows it. */
export class CloudflarePurger {
  readonly #zone: CloudflareZone
  readonly #siteTag: string
  readonly #pending = new Set<string>()
  #client: Promise<Cloudflare> | undefined
  #tokens = BURST
  #refilledAt = Date.now()
  #retryMs = FIRST_RETRY_MS
  #busy = false

  constructor(zone: CloudflareZone) {
    this.#zone = zone
    this.#siteTag = encodeCacheTag(zone.site, SITE_TAG)
  }

  connect() {
    this.#client ??= cloudflareClient(this.#zone.apiToken)
    return this.#client
  }

  purge(tags: readonly string[]) {
    for (const tag of tags) {
      const encoded = encodeCacheTag(this.#zone.site, tag)
      if (fitsCacheTag(encoded)) this.#pending.add(encoded)
    }
    this.#schedule()
  }

  #schedule(delayMs = COLLECT_MS) {
    if (this.#busy || this.#pending.size === 0) return
    this.#busy = true
    setTimeout(() => void this.#run(), delayMs).unref()
  }

  async #run() {
    const next = await this.#flush()
    this.#busy = false
    this.#schedule(next)
  }

  #flush() {
    const now = Date.now()
    this.#tokens = Math.min(
      BURST,
      this.#tokens + (now - this.#refilledAt) / REFILL_MS,
    )
    this.#refilledAt = now
    if (this.#tokens < 1) return (1 - this.#tokens) * REFILL_MS
    const tags = [...this.#pending]
    this.#pending.clear()
    const escalate =
      tags.includes(this.#siteTag) ||
      Math.ceil(tags.length / TAGS_PER_REQUEST) > this.#tokens
    return this.#send(
      escalate ? [[this.#siteTag]] : chunks(tags, TAGS_PER_REQUEST),
    )
  }

  async #send(batches: string[][]): Promise<number> {
    const [batch, ...rest] = batches
    if (!batch) return COLLECT_MS
    this.#tokens--
    const retryMs = await this.#request(batch)
    if (retryMs === null) return this.#send(rest)
    for (const tag of batches.flat()) this.#pending.add(tag)
    return retryMs
  }

  /** Purges every stored page right away. Rejects when the site lacks the Cloudflare SDK or Cloudflare refuses the token, and retries later after other failures. */
  async purgeSite() {
    await this.connect()
    this.#tokens--
    try {
      await this.#call([this.#siteTag], { timeout: START_TIMEOUT_MS })
    } catch (error) {
      if (failureOf(error).refused) throw new Error(REFUSED, { cause: error })
      this.#pending.add(this.#siteTag)
      this.#schedule()
    }
  }

  async #call(tags: string[], options?: { timeout: number }) {
    const client = await this.connect()
    await client.cache.purge({ zone_id: this.#zone.zoneId, tags }, options)
  }

  async #request(tags: string[]) {
    try {
      await this.#call(tags)
    } catch (error) {
      const { refused, retryAfterMs } = failureOf(error)
      if (!refused) return this.#backoff(error, retryAfterMs ?? 0)
      logger.error({ err: error }, REFUSED)
    }
    this.#retryMs = FIRST_RETRY_MS
    return null
  }

  #backoff(error: unknown, retryAfterMs: number) {
    const delayMs = Math.max(retryAfterMs, this.#retryMs)
    this.#retryMs = Math.min(this.#retryMs * 2, MAX_RETRY_MS)
    logger.warn(
      { err: error, retryInMs: delayMs },
      'Cloudflare cache purge failed; retrying',
    )
    return delayMs
  }
}

/** The process's purger for `zone`, shared by the cache handler and the instrumentation hook. */
export const cdnPurger = (zone: CloudflareZone) =>
  processShared('cdn-purger', zone, (config) => new CloudflarePurger(config))

/** Purges the whole site at start and again once the previous release drained, unless this release rolled out earlier and purged then. Rejects when the site could purge nothing. */
export async function purgeAfterStart(
  zone: CloudflareZone,
  settled: Promise<boolean> = releaseSettled(zone.site),
) {
  if (await settled) {
    logger.info(
      'This release purged the CDN when it rolled out; not purging at start',
    )
    return
  }
  const purger = cdnPurger(zone)
  await purger.purgeSite()
  setTimeout(() => purger.purge([SITE_TAG]), DEPLOY_DRAIN_MS).unref()
}
