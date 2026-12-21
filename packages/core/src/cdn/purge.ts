import type Cloudflare from 'cloudflare'
import type { APIError } from 'cloudflare'
import type { Redis } from 'ioredis'

import { context, ROOT_CONTEXT, type Span, trace } from '@opentelemetry/api'

import type { CloudflareZone } from '#cdn/env.js'
import type { ReleaseRollout } from '#cdn/release.js'

import { sharedRedis } from '#cache/redis.js'
import { PendingLinks, TRACED_TAGS } from '#cache/trace-links.js'
import { cloudflareClient } from '#cdn/cloudflare.js'
import { MemoryPurgeQueue } from '#cdn/memory-purge-queue.js'
import { COLLECT_MS, purgeLimits, type PurgeQueue } from '#cdn/purge-queue.js'
import { RedisPurgeQueue } from '#cdn/redis-purge-queue.js'
import { encodeCacheTag, fitsCacheTag } from '#cdn/tags.js'
import { logger } from '#logger'
import { recordError, withRootSpan, withSpan } from '#observability'
import { processShared } from '#utils/process-shared.js'
import { retryAfterMsOf } from '#utils/request-errors.js'

const FIRST_RETRY_MS = 5000
const MAX_RETRY_MS = 300_000
const DEPLOY_DRAIN_MS = 120_000
const START_TIMEOUT_MS = 5000
const CHECK_TAG = 'rblocks:start-check'
const REFUSED =
  'Cloudflare refused the cache purge; check BLOCKS_CLOUDFLARE_ZONE_ID and that the token may purge the zone'

function failureOf(error: unknown) {
  const { status = 500, headers } = error as Partial<APIError>
  return {
    refused: status < 500 && status !== 429,
    retryAfterMs: headers ? retryAfterMsOf({ headers }) : null,
  }
}

/** Purges the tags of a zone that `queue` releases, retrying failed purges with backoff. */
export class CloudflarePurger {
  readonly #zone: CloudflareZone
  readonly #siteTag: string
  readonly #queue: PurgeQueue
  #client: Promise<Cloudflare> | undefined
  #retryMs = FIRST_RETRY_MS
  #timer: NodeJS.Timeout | undefined
  #dueAt = Infinity
  #running = false
  readonly #links = new PendingLinks()

  constructor(
    zone: CloudflareZone,
    queue: PurgeQueue = new MemoryPurgeQueue(zone),
  ) {
    this.#zone = zone
    this.#siteTag = purgeLimits(zone).siteTag
    this.#queue = queue
  }

  connect() {
    this.#client ??= cloudflareClient(this.#zone.apiToken)
    return this.#client
  }

  purge(tags: readonly string[]) {
    const encoded = tags
      .map((tag) => encodeCacheTag(this.#zone.site, tag))
      .filter((tag) => fitsCacheTag(tag))
    if (encoded.length === 0) return
    this.#links.addActive()
    void this.#queue.add(encoded).then(() => this.#schedule())
  }

  /** Purges what other instances left in a shared queue. */
  resume() {
    this.#schedule()
  }

  #schedule(delayMs = COLLECT_MS) {
    const dueAt = Date.now() + delayMs
    if (dueAt >= this.#dueAt) return
    this.#dueAt = dueAt
    if (this.#running) return
    clearTimeout(this.#timer)
    this.#timer = setTimeout(
      context.bind(ROOT_CONTEXT, () => void this.#run()),
      delayMs,
    )
    this.#timer.unref()
  }

  async #run() {
    this.#running = true
    this.#dueAt = Infinity
    const { requests, nextMs } = await this.#queue.take()
    const retryMs = requests.length > 0 ? await this.#traced(requests) : null
    const delayMs = retryMs ?? nextMs
    const dueAt = Math.min(this.#dueAt, Date.now() + (delayMs ?? Infinity))
    this.#running = false
    this.#dueAt = Infinity
    if (dueAt !== Infinity) this.#schedule(Math.max(dueAt - Date.now(), 0))
  }

  #traced(requests: string[][]) {
    const tags = requests.flat()
    const attributes = {
      'rblocks.cdn.site': this.#zone.site,
      'rblocks.cdn.requests': requests.length,
      'rblocks.cdn.tags': tags.slice(0, TRACED_TAGS),
      'rblocks.cdn.whole_site': tags.includes(this.#siteTag),
    }
    return withRootSpan(
      'rblocks.cdn.purge',
      attributes,
      () => this.#send(requests),
      { links: this.#links.take() },
    )
  }

  async #send(requests: string[][]): Promise<number | null> {
    const [batch, ...rest] = requests
    if (!batch) return null
    const retryMs = await this.#request(batch)
    if (retryMs === null) return this.#send(rest)
    await this.#queue.retry(requests.flat(), retryMs, rest.length)
    return retryMs
  }

  /** Purges every stored page right away. Rejects when the site lacks the Cloudflare SDK or Cloudflare refuses the token, and retries later after other failures. */
  purgeSite() {
    const attributes = { 'rblocks.cdn.site': this.#zone.site }
    return withSpan('rblocks.cdn.purge_site', attributes, async (span) => {
      if (await this.#purgeAtStart(span, this.#siteTag)) return
      span.setAttribute('rblocks.cdn.deferred', true)
      await this.#queue.add([this.#siteTag])
      this.#schedule()
    })
  }

  /** Checks that the site has the Cloudflare SDK and that Cloudflare accepts the token, with a purge of a tag no response carries. Rejects like `purgeSite`, and leaves other failures to later purges. */
  verify() {
    const attributes = { 'rblocks.cdn.site': this.#zone.site }
    return withSpan('rblocks.cdn.verify', attributes, async (span) => {
      await this.#purgeAtStart(span, encodeCacheTag(this.#zone.site, CHECK_TAG))
    })
  }

  async #purgeAtStart(span: Span, tag: string) {
    await this.connect()
    await this.#queue.spend()
    try {
      await this.#call([tag], { timeout: START_TIMEOUT_MS })
      return true
    } catch (error) {
      if (failureOf(error).refused) throw new Error(REFUSED, { cause: error })
      recordError(span, error)
      return false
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
      const span = trace.getActiveSpan()
      if (span) recordError(span, error)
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
    trace.getActiveSpan()?.setAttribute('rblocks.cdn.retry_in_ms', delayMs)
    logger.warn(
      { err: error, retryInMs: delayMs },
      'Cloudflare cache purge failed; retrying',
    )
    return delayMs
  }
}

/** The process's purger for `zone`, shared by the cache handler and the instrumentation hook. Through `redis` it shares its queue and the purge rate with the site's other instances. */
export const cdnPurger = (zone: CloudflareZone, redis?: Promise<Redis>) =>
  processShared(
    'cdn-purger',
    zone,
    (config) =>
      new CloudflarePurger(config, redis && new RedisPurgeQueue(redis, config)),
  )

/** Purges the whole site at start and again once the previous release drained, unless `rollout` settled: then it only checks that Cloudflare accepts the token. Rejects when the site lacks the Cloudflare SDK or Cloudflare refuses the token. */
export async function purgeAfterStart(
  zone: CloudflareZone,
  rollout: ReleaseRollout,
) {
  const purger = cdnPurger(zone, sharedRedis())
  purger.resume()
  if (await rollout.settled()) {
    await purger.verify()
    logger.info(
      'This release purged the CDN when it rolled out; not purging at start',
    )
    return
  }
  await purger.purgeSite()
  await rollout.purged()
  setTimeout(() => purger.purge([zone.siteTag]), DEPLOY_DRAIN_MS).unref()
}
