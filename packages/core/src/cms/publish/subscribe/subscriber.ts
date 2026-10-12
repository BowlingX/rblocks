import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { noop } from 'es-toolkit'
import { print } from 'graphql'
import { createClient, type Client, type ClientOptions } from 'graphql-ws'
import { setTimeout as sleep } from 'node:timers/promises'
import { WebSocket as NodeWebSocket } from 'ws'

import { UNAUTHENTICATED_CODE } from '#auth-actions'

import type { OAuthTokenClient } from './token-client.js'

export type CreateWsClient = (options: ClientOptions) => Client

type NodeWebSocketCtor = new (
  url: string,
  protocols?: string | string[],
  options?: { headers?: Record<string, string> },
) => unknown

export interface SubscriberOptions {
  /** WebSocket URL to the GraphQL endpoint (e.g. `ws://localhost:9005/api/graphql`). */
  wsEndpoint: string
  tokenClient: OAuthTokenClient
  /** Label included in log lines so multiple subscribers can be told apart. */
  name?: string
  /** Override for tests. */
  createWsClient?: CreateWsClient
}

/** The WebSocket URL of a GraphQL endpoint: `ws:` for `http:`, `wss:` for `https:`. */
export function deriveWsEndpoint(graphqlUrl: string) {
  const url = new URL(graphqlUrl)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}

export interface Subscriber extends AsyncDisposable {
  /** Subscribes until the returned function is called, subscribing again after an error. */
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

const backoffMs = (retries: number) =>
  Math.min(30_000, 1000 * 2 ** Math.min(retries, 5))

/** An operation refused for its token: the backend checks the bearer per operation, so a stale token never closes the socket. */
function isUnauthenticated(error: unknown) {
  return (
    Array.isArray(error) &&
    error.some(
      (entry: { extensions?: { code?: unknown } }) =>
        entry?.extensions?.code === UNAUTHENTICATED_CODE,
    )
  )
}

function wrapWithBearer(
  Base: NodeWebSocketCtor,
  tokenClient: OAuthTokenClient,
): NodeWebSocketCtor {
  const BaseCtor = Base as unknown as new (...args: unknown[]) => object
  return class BearerAuthWebSocket extends BaseCtor {
    constructor(url: string, protocols?: string | string[]) {
      const token = tokenClient.peekToken()
      const headers: Record<string, string> = {}
      if (token) headers['Authorization'] = `Bearer ${token}`
      super(url, protocols, { headers })
    }
  } as unknown as NodeWebSocketCtor
}

export function createSubscriber(options: SubscriberOptions): Subscriber {
  const factory = options.createWsClient ?? createClient
  const webSocketImpl = wrapWithBearer(
    NodeWebSocket as unknown as NodeWebSocketCtor,
    options.tokenClient,
  )

  const logPrefix = options.name
    ? `[rblocks] subscriber[${options.name}]`
    : '[rblocks] subscriber'
  let attempts = 0
  let wasConnected = false
  let handshakeOk = false
  let renewingToken = false

  const client = factory({
    url: async () => {
      attempts++
      handshakeOk = false
      console.info(
        `${logPrefix} connect attempt (${attempts})`,
        options.wsEndpoint,
      )
      try {
        await options.tokenClient.getAccessToken()
      } catch (err) {
        console.error(`${logPrefix} connect attempt (${attempts}) failed:`, err)
      }
      return options.wsEndpoint
    },
    webSocketImpl,
    retryAttempts: Infinity,
    retryWait: async (retries) => {
      await sleep(backoffMs(retries))
    },
    shouldRetry: () => true,
    keepAlive: 10_000,
    connectionAckWaitTimeout: 10_000,
    on: {
      connected: () => {
        console.info(
          `${logPrefix} ${wasConnected ? 'reconnected' : 'connected'}`,
          options.wsEndpoint,
          `(attempt ${attempts})`,
        )
        wasConnected = true
        handshakeOk = true
        renewingToken = false
      },
      closed: (event) => {
        const code = (event as { code?: number }).code
        // A non-normal close before the handshake (e.g. 1006 from an
        // Authorization rejection at the HTTP upgrade, which can't surface as
        // 4401/4403): drop the token so the next reconnect refetches.
        const rejected =
          code === 4401 ||
          code === 4403 ||
          (!handshakeOk && code !== 1000 && code !== 1001)
        if (rejected) options.tokenClient.invalidate()
      },
      error: (err) => {
        console.error(`${logPrefix} error (attempt ${attempts}):`, err)
      },
    },
  })

  const dispose = async () => {
    await client.dispose()
  }

  /** Reconnects once with a fresh token, however many operations it refused. */
  const renewToken = () => {
    if (renewingToken) return
    renewingToken = true
    options.tokenClient.invalidate()
    client.terminate()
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
        unsubscribe = client.subscribe(payload, {
          next: (result) => {
            failures = 0
            if (result.data) sink.next(result.data as never)
          },
          error: (error) => {
            sink.error(error)
            if (stopped) return
            if (isUnauthenticated(error)) renewToken()
            retry = setTimeout(start, backoffMs(failures++))
          },
          complete: sink.complete ?? noop,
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
