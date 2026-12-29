import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { clamp, noop } from 'es-toolkit'
import { print } from 'graphql'
import { createClient, type Client, type ClientOptions } from 'graphql-ws'
import { setTimeout as sleep } from 'node:timers/promises'
import { WebSocket as NodeWebSocket } from 'ws'

import { UNAUTHENTICATED_CODE } from '#auth-actions'
import { logger } from '#logger'
import { backoffMs } from '#utils/backoff-ms.js'

import type { OAuthTokenClient } from './token-client.js'

export type CreateWsClient = (options: ClientOptions) => Client

export interface SubscriberOptions {
  /** WebSocket URL to the GraphQL endpoint (e.g. `ws://localhost:9005/api/graphql`). */
  wsEndpoint: string
  tokenClient: OAuthTokenClient
  /** Label included in log lines so multiple subscribers can be told apart. */
  name?: string
  /** Override for tests. */
  createWsClient?: CreateWsClient
  /** Called once a lost connection or a failed subscription starts again, with the time since when events may be missing. */
  onReconnect?: (missedSince: Date) => void
}

/** The WebSocket URL of a GraphQL endpoint: `ws:` for `http:`, `wss:` for `https:`. */
export function deriveWsEndpoint(graphqlUrl: string) {
  const url = new URL(graphqlUrl)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}

export interface Subscriber extends AsyncDisposable {
  /** Subscribes until the returned function is called, resubscribing after an error or an event with errors. */
  subscribe<TData, TVars>(
    document: TypedDocumentNode<TData, TVars>,
    variables: TVars,
    sink: {
      next: (data: TData) => void
      error: (err: unknown) => void
      complete?: () => void
    },
  ): () => void
  dispose(): Promise<void>
}

const PING_MS = 10_000
const PONG_WAIT_MS = 5_000
/** How far a replay reaches back at least: the backend's default `PG_STATEMENT_TIMEOUT`, which an event may take to fail. */
const MIN_REPLAY_MS = 60_000
/** How far it reaches back at most, on a stream that was quiet for long. */
const MAX_REPLAY_MS = 60 * 60_000

function isUnauthenticated(error: unknown) {
  return (
    Array.isArray(error) &&
    error.some(
      (entry: { extensions?: { code?: unknown } }) =>
        entry?.extensions?.code === UNAUTHENTICATED_CODE,
    )
  )
}

function bearerWebSocket(tokenClient: OAuthTokenClient) {
  const BaseCtor = NodeWebSocket as unknown as new (
    ...args: unknown[]
  ) => object
  return class BearerAuthWebSocket extends BaseCtor {
    constructor(url: string, protocols?: string | string[]) {
      const token = tokenClient.peekToken()
      const headers: Record<string, string> = {}
      if (token) headers['Authorization'] = `Bearer ${token}`
      super(url, protocols, { headers })
    }
  }
}

function socketError(event: unknown) {
  if (event instanceof Error) return event
  const error: unknown =
    event && typeof event === 'object' && Reflect.get(event, 'error')
  return error instanceof Error
    ? error
    : new Error('WebSocket connection failed')
}

function connectionLifecycle(
  options: SubscriberOptions,
  terminate: () => void,
) {
  const { name, wsEndpoint, tokenClient } = options
  const log = logger.child({
    component: 'subscriber',
    name,
    endpoint: wsEndpoint,
  })
  let attempts = 0
  let wasConnected = false
  let handshakeOk = false
  let renewingToken = false
  let heardAt = Date.now()
  let missedSince: number | null = null
  let silence: ReturnType<typeof setTimeout> | undefined

  return {
    on: {
      connected: () => {
        log.info(
          { attempt: attempts, reconnected: wasConnected },
          'Subscription connected',
        )
        wasConnected = true
        handshakeOk = true
        renewingToken = false
        if (missedSince !== null) {
          options.onReconnect?.(new Date(missedSince))
          missedSince = null
        }
      },
      message: () => {
        heardAt = Date.now()
        clearTimeout(silence)
      },
      ping: (received) => {
        if (received) return
        clearTimeout(silence)
        silence = setTimeout(() => {
          log.error('Subscription connection stopped answering')
          terminate()
        }, PONG_WAIT_MS)
      },
      closed: (event) => {
        clearTimeout(silence)
        missedSince ??= heardAt
        const code = (event as { code?: number }).code
        // A non-normal close before the handshake (e.g. 1006 from an
        // Authorization rejection at the HTTP upgrade, which can't surface as
        // 4401/4403): drop the token so the next reconnect refetches.
        const rejected =
          code === 4401 ||
          code === 4403 ||
          (!handshakeOk && code !== 1000 && code !== 1001)
        if (rejected) tokenClient.invalidate()
      },
      error: (err) => {
        log.error(
          { err: socketError(err), attempt: attempts },
          'Subscription error',
        )
      },
    } satisfies ClientOptions['on'],
    url: async () => {
      attempts++
      handshakeOk = false
      log.debug({ attempt: attempts }, 'Connecting subscription')
      try {
        await tokenClient.getAccessToken()
      } catch (err) {
        log.error({ err, attempt: attempts }, 'Subscription connection failed')
      }
      return wsEndpoint
    },
    renewToken: () => {
      if (renewingToken) return
      renewingToken = true
      tokenClient.invalidate()
      terminate()
    },
  }
}

export function createSubscriber(options: SubscriberOptions): Subscriber {
  const factory = options.createWsClient ?? createClient
  const connection = connectionLifecycle(options, () => client.terminate())
  const client: Client = factory({
    url: connection.url,
    webSocketImpl: bearerWebSocket(options.tokenClient),
    retryAttempts: Infinity,
    retryWait: async (retries) => {
      await sleep(backoffMs(retries))
    },
    shouldRetry: () => true,
    keepAlive: PING_MS,
    connectionAckWaitTimeout: 10_000,
    on: connection.on,
  })

  const dispose = async () => {
    await client.dispose()
  }

  return {
    subscribe(document, variables, sink) {
      const payload = {
        query: print(document),
        variables: (variables ?? {}) as Record<string, unknown>,
      }
      let stopped = false
      let failures = 0
      let retry: ReturnType<typeof setTimeout> | undefined
      let unsubscribe: () => void = noop
      const start = () => {
        let failed = false
        let heardAt = Date.now()
        const fail = (error: unknown, refused = false) => {
          if (failed) return
          failed = true
          sink.error(error)
          if (stopped) return
          const now = Date.now()
          const missedSince = new Date(
            clamp(heardAt, now - MAX_REPLAY_MS, now - MIN_REPLAY_MS),
          )
          retry = setTimeout(() => {
            const closeFailed = unsubscribe
            // The new stream first: the client closes its socket with the last subscription.
            start()
            closeFailed()
            if (!refused) options.onReconnect?.(missedSince)
          }, backoffMs(failures++))
        }
        unsubscribe = client.subscribe(payload, {
          next: (result) => {
            if (result.data) sink.next(result.data as never)
            if (result.errors?.length) {
              fail(
                result.errors,
                !result.data && isUnauthenticated(result.errors),
              )
              return
            }
            failures = 0
            heardAt = Date.now()
          },
          error: (error) => {
            fail(error)
            if (!stopped && isUnauthenticated(error)) connection.renewToken()
          },
          complete: () => {
            if (!failed) sink.complete?.()
          },
        })
      }
      start()
      return () => {
        stopped = true
        clearTimeout(retry)
        unsubscribe()
      }
    },
    dispose,
    [Symbol.asyncDispose]: dispose,
  }
}
