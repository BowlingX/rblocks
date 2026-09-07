import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { print } from 'graphql'
import { createClient, type Client, type ClientOptions } from 'graphql-ws'
import { setTimeout as sleep } from 'node:timers/promises'
import { WebSocket as NodeWebSocket } from 'ws'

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

export interface Subscriber extends AsyncDisposable {
  subscribe<TData, TVars>(
    document: TypedDocumentNode<TData, TVars>,
    variables: TVars,
    sink: {
      next: (data: TData) => void
      error: (err: unknown) => void
      complete: () => void
    },
  ): () => void
  dispose(): Promise<void>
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
      await sleep(Math.min(30_000, 1000 * 2 ** Math.min(retries, 5)))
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
      },
      closed: (event) => {
        const code = (event as { code?: number }).code
        if (code === 4401 || code === 4403) {
          options.tokenClient.invalidate()
          return
        }
        // A non-normal close before the handshake (e.g. 1006 from an
        // Authorization rejection at the HTTP upgrade, which can't surface as
        // 4401/4403): drop the token so the next reconnect refetches.
        if (!handshakeOk && code !== 1000 && code !== 1001) {
          options.tokenClient.invalidate()
        }
      },
      error: (err) => {
        console.error(`${logPrefix} error (attempt ${attempts}):`, err)
      },
    },
  })

  const dispose = async () => {
    await client.dispose()
  }

  return {
    subscribe(document, variables, sink) {
      return client.subscribe(
        {
          query: print(document),
          variables: (variables ?? {}) as Record<string, unknown>,
        },
        {
          next: (result) => {
            if (result.data) sink.next(result.data as never)
          },
          error: sink.error,
          complete: sink.complete,
        },
      )
    },
    dispose,
    [Symbol.asyncDispose]: dispose,
  }
}
