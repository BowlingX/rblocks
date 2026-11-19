import type { ChainableCommander, Redis } from 'ioredis'

import {
  addToSetMap,
  removeFromSetMap,
} from '@rblocks/core/internal/utils/set-map.js'
import { createOutageLog, logRedisConnection } from '@rblocks/core/logger'
import { randomUUID } from 'node:crypto'

import type { CaptureResult } from '#tools/render/target.js'

import type { McpStores } from './index.js'

import {
  CAPTURE_PENDING,
  CAPTURE_TTL_MS,
  CAPTURE_UNCLAIMED,
  CAPTURES_PER_OWNER,
  type CaptureOwner,
  type CaptureStore,
  DROPPED_CAPTURE,
  pendingAfter,
} from './capture-store.js'
import { createMemoryOnceStore, type OnceStore } from './once-store.js'

const PREFIX = 'rblocks:mcp:'
const CAPTURES_CHANNEL = `${PREFIX}captures`

const slotKey = (id: string) => `${PREFIX}capture:${id}`
const resultKey = (id: string) => `${PREFIX}capture:${id}:result`
const claimedKey = (id: string) => `${PREFIX}capture:${id}:claimed`
const quotaKey = (quota: string) => `${PREFIX}captures:${quota}`

type Listen = (id: string, onSettled: () => void) => Promise<() => void>

interface Connection {
  commands: Redis
  subscriber: Redis
  listen: Listen
}

function captureEvents(subscriber: Redis): Listen {
  const waiting = new Map<string, Set<() => void>>()
  let subscribed: Promise<unknown> | undefined
  subscriber.on('message', (_channel: string, id: string) => {
    for (const listener of waiting.get(id) ?? []) listener()
  })
  return async (id, onSettled) => {
    subscribed ??= subscriber
      .subscribe(CAPTURES_CHANNEL)
      .catch((error: unknown) => {
        subscribed = undefined
        throw error
      })
    addToSetMap(waiting, id, onSettled)
    const stop = () => removeFromSetMap(waiting, id, onSettled)
    try {
      await subscribed
    } catch (error) {
      stop()
      throw error
    }
    return stop
  }
}

async function connect(url: string): Promise<Connection> {
  const { Redis } = await import('ioredis')
  const options = { maxRetriesPerRequest: 1, connectTimeout: 2_000 }
  const commands = new Redis(url, { ...options, commandTimeout: 1_000 })
  const subscriber = new Redis(url, { ...options, lazyConnect: true })
  logRedisConnection(commands, { component: 'mcp', purpose: 'commands' })
  logRedisConnection(subscriber, { component: 'mcp', purpose: 'listen' })
  return { commands, subscriber, listen: captureEvents(subscriber) }
}

async function run(transaction: ChainableCommander) {
  const results = await transaction.exec()
  if (!results) throw new Error('Redis transaction aborted')
  return results.map(([error, value]) => {
    if (error) throw error
    return value
  })
}

async function claimInRedis(redis: Redis, key: string, ttlMs: number) {
  if (redis.status === 'reconnecting') throw new Error('Redis is reconnecting')
  const held = await redis.set(
    `${PREFIX}once:${key}`,
    '1',
    'PX',
    Math.max(1, Math.ceil(ttlMs)),
    'NX',
  )
  return held === 'OK'
}

function redisOnceStore(connection: () => Promise<Connection>): OnceStore {
  const local = createMemoryOnceStore()
  const outage = createOutageLog(
    'warn',
    { component: 'mcp' },
    'Used DPoP proofs and MCP App nonces are checked on this instance alone until Redis answers again',
  )
  return {
    async claim(key, ttlMs) {
      if (!(await local.claim(key, ttlMs))) return false
      try {
        const { commands } = await connection()
        const claimed = await claimInRedis(commands, key, ttlMs)
        outage.recovered()
        return claimed
      } catch (error) {
        outage.failed(error)
        return true
      }
    },
  }
}

const holds = async (
  { commands }: Connection,
  owner: CaptureOwner,
  id: string,
) => (await commands.get(slotKey(id))) === owner.id

async function take({ commands }: Connection, owner: CaptureOwner, id: string) {
  const raw = await commands.getdel(resultKey(id))
  if (raw === null) return null
  await run(
    commands
      .multi()
      .del(slotKey(id), claimedKey(id))
      .lrem(quotaKey(owner.quota), 0, id),
  )
  return JSON.parse(raw) as CaptureResult
}

function settle(
  transaction: ChainableCommander,
  id: string,
  result: CaptureResult,
) {
  return transaction
    .set(resultKey(id), JSON.stringify(result), 'PX', CAPTURE_TTL_MS, 'NX')
    .publish(CAPTURES_CHANNEL, id)
}

function redisCaptureStore(
  connection: () => Promise<Connection>,
): CaptureStore {
  return {
    async open(owner) {
      const live = await connection()
      const id = randomUUID()
      const list = quotaKey(owner.quota)
      const [, , evicted] = await run(
        live.commands
          .multi()
          .set(slotKey(id), owner.id, 'PX', CAPTURE_TTL_MS)
          .lpush(list, id)
          .lrange(list, CAPTURES_PER_OWNER, -1)
          .ltrim(list, 0, CAPTURES_PER_OWNER - 1)
          .pexpire(list, CAPTURE_TTL_MS),
      )
      const stale = evicted as string[]
      if (stale.length > 0) {
        const transaction = live.commands.multi()
        for (const old of stale) {
          settle(transaction, old, DROPPED_CAPTURE).del(
            slotKey(old),
            claimedKey(old),
          )
        }
        await run(transaction)
      }
      return id
    },
    async fulfil(owner, id, result) {
      const live = await connection()
      if (!(await holds(live, owner, id))) return false
      await run(settle(live.commands.multi(), id, result))
      return true
    },
    async claim(owner, id) {
      const live = await connection()
      if (!(await holds(live, owner, id))) return false
      await live.commands.set(claimedKey(id), '1', 'PX', CAPTURE_TTL_MS)
      return true
    },
    async wait(owner, id, timeoutMs) {
      const live = await connection()
      if (!(await holds(live, owner, id))) return null
      const { promise, resolve } = Promise.withResolvers<void>()
      const stop = await live.listen(id, resolve)
      try {
        const ready = await take(live, owner, id)
        if (ready) return ready
        await pendingAfter(promise, timeoutMs)
        const late = await take(live, owner, id)
        if (late) return late
        const claimed = await live.commands.exists(claimedKey(id))
        return claimed ? CAPTURE_PENDING : CAPTURE_UNCLAIMED
      } finally {
        stop()
      }
    },
  }
}

export interface RedisMcpStores extends McpStores {
  /** Closes the connections once they are no longer needed, such as at the end of a test. */
  close(): Promise<void>
}

/** Shares the MCP endpoint's state between instances through Redis or Valkey; connects on first use. */
export function createRedisStores(url: string): RedisMcpStores {
  let connection: Promise<Connection> | undefined
  const live = () => (connection ??= connect(url))
  return {
    once: redisOnceStore(live),
    captures: redisCaptureStore(live),
    async close() {
      if (!connection) return
      const { commands, subscriber } = await connection
      subscriber.disconnect()
      await commands.quit()
    },
  }
}
