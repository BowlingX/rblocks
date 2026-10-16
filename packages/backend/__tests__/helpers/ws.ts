import type { AddressInfo } from 'node:net'

import { serve, upgradeWebSocket } from '@hono/node-server'
import { createClient } from 'graphql-ws'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import { expect, onTestFinished, vi } from 'vitest'
import { WebSocket as NodeWebSocket, WebSocketServer } from 'ws'

import type { Collaboration } from '#hocuspocus/instance.js'

import { closeListener } from '#lib/close-listener.js'

import { openOwnerClient } from './pg-session.js'
import { createTestRuntime } from './test-context.js'
import { getAuthPool } from './utils.js'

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

export const SUBSCRIPTION_DEADLINE_MS = 15_000

const TRIGGER_RETRY_MS = 500

/**
 * Postgres has no cross-session view of active LISTENs, so an event fired
 * before the server's subscription LISTEN commits is lost silently — no
 * fixed pre-trigger sleep can close that race. Re-fires the trigger until
 * the pending subscription message resolves.
 */
export async function triggerUntilMessage<T>(
  pending: Promise<T>,
  trigger: () => Promise<unknown>,
  deadlineAt = Date.now() + SUBSCRIPTION_DEADLINE_MS,
): Promise<T> {
  await trigger()
  const result = await withTimeout(pending, TRIGGER_RETRY_MS)
  if (result !== undefined) return result
  if (Date.now() >= deadlineAt) {
    throw new Error('timeout waiting for subscription event')
  }
  return triggerUntilMessage(pending, trigger, deadlineAt)
}

export interface WsTestServer extends AsyncDisposable {
  port: number
  hocuspocus: Collaboration
}

export async function startWsServer(): Promise<WsTestServer> {
  await using stack = new AsyncDisposableStack()
  const { app, hocuspocus } = await createTestRuntime(stack, {
    upgradeWebSocket,
  })
  const wss = stack.adopt(new WebSocketServer({ noServer: true }), (sockets) =>
    sockets.close(),
  )
  const server = stack.adopt(
    serve({ fetch: app.fetch, port: 0, websocket: { server: wss } }),
    (listener) => closeListener(listener, wss),
  )
  await once(server, 'listening')
  const owned = stack.move()

  return {
    port: (server.address() as AddressInfo).port,
    hocuspocus,
    [Symbol.asyncDispose]: () => owned.disposeAsync(),
  }
}

/** Fakes the server's revalidation interval for the rest of the test. */
export function useFakeIntervals() {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  onTestFinished(() => {
    vi.useRealTimers()
  })
}

/** Resolves once the server watches the open socket; a loaded runner can take seconds to run the first operation. */
export async function untilRevalidating() {
  await vi.waitFor(() => expect(vi.getTimerCount()).toBeGreaterThan(0), {
    timeout: SUBSCRIPTION_DEADLINE_MS,
  })
}

/** Bans `userId`, which announces nothing, then runs the server's periodic socket check. */
export async function banAndRevalidate(userId: string) {
  await untilRevalidating()
  await getAuthPool().query(`update "user" set banned = true where id = $1`, [
    userId,
  ])
  await vi.runOnlyPendingTimersAsync()
}

/** `open`, or the handshake error, which names the refusing HTTP status. */
export function upgradeOutcome(
  port: number,
  headers: Record<string, string>,
  path = '/api/collaboration',
): Promise<string> {
  return new Promise<string>((resolve) => {
    const socket = new NodeWebSocket(`ws://127.0.0.1:${port}${path}`, {
      headers,
    })
    socket.on('error', (error) => resolve(error.message))
    socket.on('open', () => {
      socket.close()
      resolve('open')
    })
  })
}

export interface WsSubscriber extends AsyncDisposable {
  subscribe<T>(
    query: string,
    variables?: Record<string, unknown>,
  ): {
    next(): Promise<SubscriptionMessage<T>>
  }
}

export type NodeWebSocketCtor = new (
  url: string,
  protocols?: string | string[],
  options?: { headers?: Record<string, string> },
) => unknown

export function wrapWithHeaders(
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

  await using owner = await openOwnerClient()
  const userId = `${triggerLabel}-user`
  const userEmail = `${triggerLabel}@test.com`
  await owner.client.query(
    `insert into app_auth."user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
     values ($1, 'Trig', $2, true, 'publisher', now(), now())
     on conflict (id) do nothing`,
    [userId, userEmail],
  )

  const publishIds: string[] = []
  try {
    const message = await triggerUntilMessage(stream.next(), async () => {
      const {
        rows: [pub],
      } = await owner.client.query<{ id: string }>(
        `insert into app_public.publish (status, created_by)
         values ('pending', $1)
         returning id`,
        [userId],
      )
      publishIds.push(pub!.id)
    })

    expect(message.type).toBe('next')
    expect(message.payload?.data?.publishChanged?.event).toBe('create')
    const publishId = message.payload?.data?.publishChanged?.publish?.rowId
    expect(publishIds).toContain(publishId)

    return { message, publishId: publishId! }
  } finally {
    await owner.client.query(
      `delete from app_public.publish where id = any($1)`,
      [publishIds],
    )
    await owner.client.query(`delete from app_auth."user" where id = $1`, [
      userId,
    ])
  }
}
