import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { noop } from 'es-toolkit'
import { print } from 'graphql'
import { createClient, type Client, type ClientOptions } from 'graphql-ws'
import { setTimeout as sleep } from 'node:timers/promises'
import { WebSocket as NodeWebSocket } from 'ws'

import { UNAUTHENTICATED_CODE } from '#auth-actions'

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
  /** Called when the socket connects again, with the time the connection was first lost; events in between were not delivered. */
  onReconnect?: (disconnectedAt: Date) => void
}

/** The WebSocket URL of a GraphQL endpoint: `ws:` for `http:`, `wss:` for `https:`. */
export function deriveWsEndpoint(graphqlUrl: string) {
  const url = new URL(graphqlUrl)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}

export interface Subscriber extends AsyncDisposable {
  /** Subscribes until the returned function is called, resubscribing after an error. */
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

function connectionLifecycle(options: SubscriberOptions) {
  const { name, wsEndpoint, tokenClient } = options
  const logPrefix = `[rblocks] subscriber${name ? `[${name}]` : ''}`
  let attempts = 0
  let wasConnected = false
  let handshakeOk = false
  let renewingToken = false
  let disconnectedAt: number | null = null

  return {
    on: {
      connected: () => {
        console.info(
          `${logPrefix} ${wasConnected ? 'reconnected' : 'connected'}`,
          wsEndpoint,
          `(attempt ${attempts})`,
        )
        wasConnected = true
        handshakeOk = true
        renewingToken = false
        if (disconnectedAt !== null) {
          options.onReconnect?.(new Date(disconnectedAt))
          disconnectedAt = null
        }
      },
      closed: (event) => {
        if (wasConnected) disconnectedAt ??= Date.now()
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
        console.error(`${logPrefix} error (attempt ${attempts}):`, err)
      },
    } satisfies ClientOptions['on'],
    url: async () => {
      attempts++
      handshakeOk = false
      console.info(`${logPrefix} connect attempt (${attempts})`, wsEndpoint)
      try {
        await tokenClient.getAccessToken()
      } catch (err) {
        console.error(`${logPrefix} connect attempt (${attempts}) failed:`, err)
      }
      return wsEndpoint
    },
    renewToken: (client: Client) => {
      if (renewingToken) return
      renewingToken = true
      tokenClient.invalidate()
      client.terminate()
    },
  }
}

export function createSubscriber(options: SubscriberOptions): Subscriber {
  const factory = options.createWsClient ?? createClient
  const connection = connectionLifecycle(options)
  const client = factory({
    url: connection.url,
    webSocketImpl: bearerWebSocket(options.tokenClient),
    retryAttempts: Infinity,
    retryWait: async (retries) => {
      await sleep(backoffMs(retries))
    },
    shouldRetry: () => true,
    keepAlive: 10_000,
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
        unsubscribe = client.subscribe(payload, {
          next: (result) => {
            failures = 0
            if (result.data) sink.next(result.data as never)
          },
          error: (error) => {
            sink.error(error)
            if (stopped) return
            if (isUnauthenticated(error)) connection.renewToken(client)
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
