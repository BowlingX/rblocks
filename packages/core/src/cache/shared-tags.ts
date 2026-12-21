import type { Redis } from 'ioredis'

import { context, ROOT_CONTEXT, type Link } from '@opentelemetry/api'
import { randomUUID } from 'node:crypto'

import { luaScript } from '#cache/redis.js'
import {
  activeTraceparent,
  PendingLinks,
  TRACED_TAGS,
} from '#cache/trace-links.js'
import { siteHost } from '#cdn/env.js'
import { createOutageLog, logRedisConnection } from '#logger'
import { withRootSpan, withSpan } from '#observability'
import { getOrCreate } from '#utils/get-or-create.js'
import { processShared } from '#utils/process-shared.js'

interface Durations {
  expire?: number
}

type Expire = (tags: string[], durations?: Durations) => Promise<void>

const LOGGED_TAGS = 20_000
const FIRST_RETRY_MS = 1000
const MAX_RETRY_MS = 30_000
const ignore = () => {}
const EXPIRED = 'expired'
const STALE = 'stale'

const PUBLISH = luaScript<number>(`
local epoch = redis.call('INCR', KEYS[1])
for i = 2, #ARGV, 2 do
  redis.call('ZADD', KEYS[2], epoch, ARGV[i])
  redis.call('HSET', KEYS[3], ARGV[i], ARGV[i + 1])
end
local excess = redis.call('ZCARD', KEYS[2]) - ${LOGGED_TAGS}
if excess > 0 then
  local dropped = redis.call('ZRANGE', KEYS[2], 0, excess - 1, 'WITHSCORES')
  for i = 1, #dropped, 2 do redis.call('HDEL', KEYS[3], dropped[i]) end
  redis.call('ZREMRANGEBYRANK', KEYS[2], 0, excess - 1)
  redis.call('SET', KEYS[4], dropped[#dropped])
end
redis.call('PUBLISH', KEYS[5], ARGV[1])
return epoch`)

const CHANGES = luaScript<[number, string, number, ...string[]]>(`
redis.call('SET', KEYS[6], ARGV[2], 'NX')
local generation = redis.call('GET', KEYS[6])
local epoch = tonumber(redis.call('GET', KEYS[1]) or '0')
local since = tonumber(ARGV[1])
if since < 0 or epoch == since then return {epoch, generation, 0} end
local floor = tonumber(redis.call('GET', KEYS[4]) or '0')
if epoch < since or floor > since then return {epoch, generation, 1} end
local result = {epoch, generation, 0}
local changed = redis.call('ZRANGEBYSCORE', KEYS[2], '(' .. since, '+inf', 'WITHSCORES')
for i = 1, #changed, 2 do
  table.insert(result, changed[i])
  table.insert(result, changed[i + 1])
  table.insert(result, redis.call('HGET', KEYS[3], changed[i]) or '${EXPIRED}')
end
return result`)

function keysOf(site: string) {
  const key = (name: string) => `rblocks:cache:{${site}}:${name}`
  const channel = key('changed')
  return {
    channel,
    all: [
      key('epoch'),
      key('log'),
      key('state'),
      key('floor'),
      channel,
      key('generation'),
    ],
  }
}

function encodeDurations(durations?: Durations) {
  if (!durations) return EXPIRED
  return durations.expire === undefined ? STALE : String(durations.expire)
}

function decodeDurations(encoded: string): Durations | undefined {
  if (encoded === EXPIRED) return undefined
  return encoded === STALE ? {} : { expire: Number(encoded) }
}

function firstForeignEpoch(since: number, own: Set<number>) {
  let epoch = since + 1
  while (own.has(epoch)) epoch += 1
  return epoch
}

function changesByDuration(changes: string[], foreignFrom: number) {
  const byDurations = new Map<string, string[]>()
  for (let index = 0; index < changes.length; index += 3) {
    const [tag, epoch, durations] = changes.slice(index, index + 3) as [
      string,
      string,
      string,
    ]
    if (Number(epoch) >= foreignFrom)
      getOrCreate(byDurations, durations, () => []).push(tag)
  }
  return [...byDurations].map(([durations, tags]) => ({
    tags,
    durations: decodeDurations(durations),
  }))
}

/** The tags the site's instances revalidated, shared through Redis: each instance applies the others' revalidations to its own caches as they happen, so a revalidation on one instance holds on all of them. */
export class SharedTags {
  readonly #redis: Promise<Redis>
  readonly #keys: ReturnType<typeof keysOf>
  readonly #siteTag: string
  readonly #own = new Set<number>()
  readonly #instance = randomUUID()
  readonly #links = new PendingLinks()
  readonly #outage = createOutageLog(
    'warn',
    { component: 'cache' },
    "Sharing revalidated cache tags through Redis failed; the instances miss each other's revalidations until it recovers",
  )
  #since: number | undefined
  #generation: string | undefined
  #missedFirstSync = false
  #retry: NodeJS.Timeout | undefined
  #retryMs = FIRST_RETRY_MS
  #expire: Expire | undefined
  #last: Promise<void> = Promise.resolve()
  #next: Promise<void> | undefined

  /** `siteTag` is the tag every page carries: expiring it expires every page, as a follower does when it lost track of the changes. */
  constructor(redis: Promise<Redis>, site: string, siteTag: string) {
    this.#redis = redis
    this.#keys = keysOf(site)
    this.#siteTag = siteTag
  }

  /** Starts applying the other instances' revalidations through `expire`, and resolves once it listens for them. Later calls keep the first `expire`. */
  follow(expire: Expire) {
    if (this.#expire) return
    this.#expire = expire
    return context.with(ROOT_CONTEXT, () => this.#listen())
  }

  /** Shares a revalidation this instance applied to its own caches. */
  async publish(tags: string[], durations?: Durations) {
    const encoded = encodeDurations(durations)
    const attributes = { 'rblocks.cache.tags': tags.slice(0, TRACED_TAGS) }
    await this.#outage.guard(
      () =>
        withSpan('rblocks.cache.share', attributes, async (span) => {
          const epoch = await PUBLISH(await this.#redis, this.#keys.all, [
            `${this.#instance} ${activeTraceparent()}`,
            ...tags.flatMap((tag) => [tag, encoded]),
          ])
          span.setAttribute('rblocks.cache.epoch', epoch)
          this.#own.add(epoch)
          if (this.#since === epoch - 1) this.#since = epoch
        }),
      ignore,
    )
  }

  async #listen() {
    await this.#outage.guard(async () => {
      const subscriber = (await this.#redis).duplicate()
      logRedisConnection(subscriber, { component: 'cache', purpose: 'listen' })
      const subscribe = () => subscriber.subscribe(this.#keys.channel)
      subscriber.on('message', (_channel: string, message: string) => {
        const [instance, traceparent = ''] = message.split(' ')
        if (instance !== this.#instance) this.#links.addTraceparent(traceparent)
        void this.sync()
      })
      subscriber.on('ready', () => {
        void this.#outage.guard(subscribe, ignore)
        void this.sync()
      })
      await subscribe()
    }, ignore)
  }

  /** Applies what the other instances revalidated since the last sync. */
  sync() {
    if (!this.#next) {
      this.#next = this.#last.then(() => {
        this.#next = undefined
        return this.#pull()
      })
      this.#last = this.#next
    }
    return this.#next
  }

  #pull() {
    return this.#outage.guard(
      async () => {
        const [epoch, generation, lost, ...changes] = await CHANGES(
          await this.#redis,
          this.#keys.all,
          [this.#since ?? -1, randomUUID()],
        )
        const links = this.#links.take()
        if (this.#generation !== undefined || this.#missedFirstSync) {
          const forgotten =
            this.#missedFirstSync ||
            lost === 1 ||
            generation !== this.#generation
          await this.#catchUp(epoch, forgotten ? undefined : changes, links)
        }
        this.#since = epoch
        this.#generation = generation
        this.#missedFirstSync = false
        for (const own of this.#own) if (own <= epoch) this.#own.delete(own)
        this.#retryMs = FIRST_RETRY_MS
        clearTimeout(this.#retry)
        this.#retry = undefined
      },
      () => this.#retryLater(),
    )
  }

  #retryLater() {
    if (this.#generation === undefined) this.#missedFirstSync = true
    if (this.#retry) return
    this.#retry = setTimeout(
      context.bind(ROOT_CONTEXT, () => {
        this.#retry = undefined
        void this.sync()
      }),
      this.#retryMs,
    )
    this.#retry.unref()
    this.#retryMs = Math.min(this.#retryMs * 2, MAX_RETRY_MS)
  }

  async #catchUp(epoch: number, changes: string[] | undefined, links: Link[]) {
    if (!changes) this.#own.clear()
    const changed = changes
      ? changesByDuration(
          changes,
          firstForeignEpoch(this.#since ?? 0, this.#own),
        )
      : [{ tags: [this.#siteTag], durations: undefined }]
    if (changed.length === 0) return
    const tags = changed.flatMap((change) => change.tags)
    const attributes = {
      'rblocks.cache.since': this.#since ?? 0,
      'rblocks.cache.epoch': epoch,
      'rblocks.cache.forgotten': !changes,
      'rblocks.cache.tags': tags.slice(0, TRACED_TAGS),
    }
    await withRootSpan(
      'rblocks.cache.sync',
      attributes,
      async () => {
        await Promise.all(
          changed.map((change) =>
            this.#expire?.(change.tags, change.durations),
          ),
        )
      },
      { links },
    )
  }
}

/** The process's shared tags of the site, or undefined without `redis`; see `SharedTags` for `siteTag`. */
export function sharedTags(
  redis: Promise<Redis> | undefined,
  siteTag: string,
  env: Record<string, string | undefined> = process.env,
) {
  if (!redis) return
  const site = siteHost(env)
  return processShared(
    'cache-shared-tags',
    { url: env['BLOCKS_REDIS_URL'], site },
    () => new SharedTags(redis, site, siteTag),
  )
}
