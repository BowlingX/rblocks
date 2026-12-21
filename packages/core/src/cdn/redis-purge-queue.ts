import type { Redis } from 'ioredis'

import { chunk } from 'es-toolkit'

import type { CloudflareZone } from '#cdn/env.js'

import { luaScript, NOW_MS } from '#cache/redis.js'
import { MemoryPurgeQueue } from '#cdn/memory-purge-queue.js'
import {
  COLLECT_MS,
  type PurgeBatch,
  purgeLimits,
  type PurgeQueue,
  TAGS_PER_REQUEST,
  TRAIL_MS,
} from '#cdn/purge-queue.js'
import { createOutageLog } from '#logger'

const RETAKE_MS = 5000

const earliest = (...delays: (number | undefined)[]) => {
  const known = delays.filter((delay) => delay !== undefined)
  return known.length > 0 ? Math.min(...known) : undefined
}

const refilled = (budget: string) => `${NOW_MS}
local burst, refill = tonumber(ARGV[1]), tonumber(ARGV[2])
local tokens = tonumber(redis.call('HGET', ${budget}, 'tokens') or burst)
local at = tonumber(redis.call('HGET', ${budget}, 'at') or now)
tokens = math.min(burst, tokens + (now - at) / refill)`

const SPEND = luaScript<null>(`${refilled('KEYS[1]')}
redis.call('HSET', KEYS[1], 'tokens', tostring(tokens - 1), 'at', now)
return nil`)

const ADD = luaScript<null>(`${NOW_MS}
for i = 3, #ARGV do
  redis.call('ZADD', KEYS[1], 'NX', now + tonumber(ARGV[1]), ARGV[i])
  redis.call('ZADD', KEYS[2], 'GT', now + tonumber(ARGV[2]), ARGV[i])
end
return nil`)

const RETRY = luaScript<null>(`${refilled('KEYS[2]')}
local heldUntil = now + tonumber(ARGV[3])
for i = 5, #ARGV do
  redis.call('ZADD', KEYS[1], 'NX', heldUntil, ARGV[i])
end
local held = tonumber(redis.call('HGET', KEYS[2], 'held') or 0)
tokens = math.min(burst, tokens + tonumber(ARGV[4]))
redis.call('HSET', KEYS[2], 'held', math.max(held, heldUntil), 'tokens', tostring(tokens), 'at', now)
return nil`)

const TAKE = luaScript<[number, ...string[]]>(`${refilled('KEYS[3]')}
local perRequest, siteTag = tonumber(ARGV[3]), ARGV[4]
local held = tonumber(redis.call('HGET', KEYS[3], 'held') or 0)
local queues = {KEYS[1], KEYS[2]}
local due, seen = {}, {}
for _, queue in ipairs(queues) do
  for _, tag in ipairs(redis.call('ZRANGEBYSCORE', queue, '-inf', now)) do
    if not seen[tag] then
      seen[tag] = true
      table.insert(due, tag)
    end
  end
end
local requests = 0
if #due > 0 and tokens >= 1 and now >= held then
  requests = math.ceil(#due / perRequest)
  if seen[siteTag] or requests > math.floor(tokens) then
    requests = 1
    due = {siteTag}
  end
  for _, queue in ipairs(queues) do
    redis.call('ZREMRANGEBYSCORE', queue, '-inf', now)
  end
else
  due = {}
end
redis.call('HSET', KEYS[3], 'tokens', tostring(tokens - requests), 'at', now)
local next = -1
for _, queue in ipairs(queues) do
  local head = redis.call('ZRANGE', queue, 0, 0, 'WITHSCORES')
  if head[2] then
    local wait = math.max(tonumber(head[2]) - now, 0)
    if tokens - requests < 1 then
      wait = math.max(wait, math.ceil((1 - tokens + requests) * refill))
    end
    wait = math.max(wait, held - now)
    if next < 0 or wait < next then next = wait end
  end
end
local result = {next}
for _, tag in ipairs(due) do table.insert(result, tag) end
return result`)

interface RedisQueueTiming {
  collectMs: number
  trailMs: number
}

/** The queue every instance of the site shares through Redis, so each tag is purged once however many instances revalidated it, and once more a moment later for responses that were on their way. Falls back to a queue of its own while Redis fails. */
export class RedisPurgeQueue implements PurgeQueue {
  readonly #redis: Promise<Redis>
  readonly #local: MemoryPurgeQueue
  readonly #limits: ReturnType<typeof purgeLimits>
  readonly #timing: RedisQueueTiming
  readonly #keys: { due: string; trail: string; budget: string }
  readonly #outage = createOutageLog(
    'warn',
    { component: 'cdn' },
    'Sharing CDN purges through Redis failed; this instance purges on its own until it recovers',
  )

  constructor(
    redis: Promise<Redis>,
    zone: CloudflareZone,
    timing?: RedisQueueTiming,
  ) {
    this.#redis = redis
    this.#limits = purgeLimits(zone)
    this.#local = new MemoryPurgeQueue(zone)
    this.#timing = timing ?? { collectMs: COLLECT_MS, trailMs: TRAIL_MS }
    const base = `rblocks:cdn:{${zone.zoneId}}:`
    this.#keys = {
      due: `${base}${zone.site}:due`,
      trail: `${base}${zone.site}:trail`,
      budget: `${base}budget`,
    }
  }

  #shared<T>(
    run: (redis: Redis) => Promise<T>,
    fallback: () => T | Promise<T>,
  ) {
    return this.#outage.guard(async () => run(await this.#redis), fallback)
  }

  add(tags: string[]) {
    const { due, trail } = this.#keys
    const { collectMs, trailMs } = this.#timing
    return this.#shared(
      async (redis) => {
        await ADD(redis, [due, trail], [collectMs, trailMs, ...tags])
      },
      () => this.#local.add(tags),
    )
  }

  retry(tags: string[], delayMs: number, unsent: number) {
    const { rate } = this.#limits
    return this.#shared(
      async (redis) => {
        await RETRY(
          redis,
          [this.#keys.due, this.#keys.budget],
          [rate.burst, rate.refillMs, delayMs, unsent, ...tags],
        )
      },
      () => this.#local.retry(tags, delayMs, unsent),
    )
  }

  spend() {
    const { rate } = this.#limits
    return this.#shared(
      async (redis) => {
        await SPEND(redis, [this.#keys.budget], [rate.burst, rate.refillMs])
      },
      () => this.#local.spend(),
    )
  }

  async take(): Promise<PurgeBatch> {
    const local = await this.#local.take()
    const { due, trail, budget } = this.#keys
    const { siteTag, rate } = this.#limits
    const shared = await this.#shared<PurgeBatch>(
      async (redis) => {
        const [next, ...tags] = await TAKE(
          redis,
          [due, trail, budget],
          [rate.burst, rate.refillMs, TAGS_PER_REQUEST, siteTag],
        )
        return {
          requests: chunk(tags, TAGS_PER_REQUEST),
          nextMs: next < 0 ? undefined : next,
        }
      },
      () => ({ requests: [], nextMs: RETAKE_MS }),
    )
    return {
      requests: [...local.requests, ...shared.requests],
      nextMs: earliest(local.nextMs, shared.nextMs),
    }
  }
}
