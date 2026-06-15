import type { AddressInfo } from 'node:net'

import { serve, type ServerType, upgradeWebSocket } from '@hono/node-server'
import { createClient } from 'graphql-ws'
import { Hono } from 'hono'
import { setTimeout as sleep } from 'node:timers/promises'
import { postgraphile } from 'postgraphile'
import { expect } from 'vitest'
import { WebSocket as NodeWebSocket, WebSocketServer } from 'ws'

import { createApp } from '#app.js'
import { config } from '#config.js'
import { createAuth } from '#lib/auth.js'
import { createPreset } from '#pg/graphile-config.js'

import { openOwnerClient } from './utils.js'

export interface SubscriptionMessage<T = unknown> {
  id?: string
  type: string
  payload?: { data?: T; errors?: unknown[] }
}

export interface PublishChangedPayload {
  publishChanged: {
    event: string
    publish: { rowId: string; status: string } | null
  } | null
}

function withTimeout<T>(
  promise: PromiseLike<T>,
  ms: number,
): Promise<T | void> {
  return Promise.race([
    Promise.resolve(promise),
    sleep(ms, undefined, { ref: false }),
  ])
}

export interface WsTestServer extends AsyncDisposable {
  port: number
}

export async function startWsServer(): Promise<WsTestServer> {
  const { Pool } = await import('pg')
  const pool = new Pool({ connectionString: config.DATABASE_URL })
  const authPool = new Pool({
    connectionString: config.DATABASE_URL,
    options: '-c search_path=app_auth',
  })
  const auth = createAuth(authPool)
  const preset = createPreset(pool, auth)
  const pgl = postgraphile(preset)

  const app = new Hono()
  const wss = new WebSocketServer({ noServer: true })
  const { ready } = createApp(app, pgl, auth, upgradeWebSocket)
  await ready

  let server: ServerType | null = null
  const port = await new Promise<number>((resolve, reject) => {
    server = serve(
      { fetch: app.fetch, port: 0, websocket: { server: wss } },
      (info) => {
        resolve((info as AddressInfo).port)
      },
    )
    server.on('error', reject)
  })

  return {
    port,
    async [Symbol.asyncDispose]() {
      await withTimeout(
        new Promise<void>((resolve) => server!.close(() => resolve())),
        2000,
      )
      await Promise.allSettled([
        withTimeout(pool.end(), 2000),
        withTimeout(authPool.end(), 2000),
      ])
      await withTimeout(Promise.resolve(pgl.release()), 2000)
    },
  }
}

export interface WsSubscriber extends AsyncDisposable {
  subscribe<T>(
    query: string,
    variables?: Record<string, unknown>,
  ): {
    next(): Promise<SubscriptionMessage<T>>
  }
}

type NodeWebSocketCtor = new (
  url: string,
  protocols?: string | string[],
  options?: { headers?: Record<string, string> },
) => unknown

function wrapWithHeaders(
  Base: NodeWebSocketCtor,
  headers: Record<string, string>,
): NodeWebSocketCtor {
  const BaseCtor = Base as unknown as new (...args: unknown[]) => object
  return class HeaderInjectingWs extends BaseCtor {
    constructor(url: string, protocols?: string | string[]) {
      super(url, protocols, { headers })
    }
  } as unknown as NodeWebSocketCtor
}

export async function openWsSubscriber(
  port: number,
  upgradeHeaders: Record<string, string>,
): Promise<WsSubscriber> {
  const client = createClient({
    url: `ws://127.0.0.1:${port}/api/graphql`,
    webSocketImpl: wrapWithHeaders(
      NodeWebSocket as unknown as NodeWebSocketCtor,
      upgradeHeaders,
    ),
    lazy: false,
    retryAttempts: 0,
    connectionAckWaitTimeout: 10_000,
  })

  await new Promise<void>((resolve, reject) => {
    const offConnected = client.on('connected', () => {
      offConnected()
      offError()
      resolve()
    })
    const offError = client.on('error', (err) => {
      offConnected()
      offError()
      reject(err instanceof Error ? err : new Error(String(err)))
    })
  })

  return {
    subscribe<T>(query: string, variables?: Record<string, unknown>) {
      const iter = client.iterate<T>({ query, variables: variables ?? {} })
      return {
        async next(): Promise<SubscriptionMessage<T>> {
          const { value, done } = await iter.next()
          if (done) return { type: 'complete' }
          return {
            type: 'next',
            payload: {
              data: (value.data ?? undefined) as T | undefined,
              errors: value.errors as unknown[] | undefined,
            },
          }
        },
      }
    },
    async [Symbol.asyncDispose]() {
      await client.dispose()
    },
  }
}

export async function expectPublishCreateEvent(
  port: number,
  upgradeHeaders: Record<string, string>,
  triggerLabel: string,
): Promise<{
  message: SubscriptionMessage<PublishChangedPayload>
  publishId: string
}> {
  await using subscriber = await openWsSubscriber(port, upgradeHeaders)
  const stream = subscriber.subscribe<PublishChangedPayload>(
    `subscription { publishChanged { event publish { rowId status } } }`,
  )

  // A short tick lets the server commit the LISTEN before we NOTIFY.
  await sleep(100)

  await using owner = await openOwnerClient()
  const userId = `${triggerLabel}-user`
  const userEmail = `${triggerLabel}@test.com`
  await owner.client.query(
    `insert into app_auth."user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
     values ($1, 'Trig', $2, true, 'publisher', now(), now())
     on conflict (id) do nothing`,
    [userId, userEmail],
  )

  let publishId = ''
  try {
    const {
      rows: [pub],
    } = await owner.client.query<{ id: string }>(
      `insert into app_public.publish (status, created_by)
       values ('pending', $1)
       returning id`,
      [userId],
    )
    publishId = pub!.id

    const message = await Promise.race([
      stream.next(),
      sleep(2000).then(() => {
        throw new Error('timeout waiting for create')
      }) as Promise<SubscriptionMessage<PublishChangedPayload>>,
    ])

    expect(message.type).toBe('next')
    expect(message.payload?.data?.publishChanged?.event).toBe('create')
    expect(message.payload?.data?.publishChanged?.publish?.rowId).toBe(
      publishId,
    )

    return { message, publishId }
  } finally {
    if (publishId) {
      await owner.client.query(`delete from app_public.publish where id = $1`, [
        publishId,
      ])
    }
    await owner.client.query(`delete from app_auth."user" where id = $1`, [
      userId,
    ])
  }
}
