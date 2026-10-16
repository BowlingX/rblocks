'use client'

import { type PropsWithChildren, useCallback, useMemo } from 'react'

import {
  ApolloClient,
  ApolloLink,
  CombinedGraphQLErrors,
  CombinedProtocolErrors,
  HttpLink,
} from '@apollo/client'
import { ErrorLink } from '@apollo/client/link/error'
import { GraphQLWsLink } from '@apollo/client/link/subscriptions'
import { ApolloProvider } from '@apollo/client/react'
import { getMainDefinition } from '@apollo/client/utilities'
import {
  type Client as WsClient,
  createClient as createWsClient,
} from 'graphql-ws'

import { useOnSessionTokenRotation } from '#app/auth/use-session-token-rotation.js'
import { reportPossibleSessionExpiry } from '#app/session-expired'
import { UNAUTHENTICATED_CODE, UNAUTHENTICATED_MESSAGE } from '#auth-actions'
import { createCmsCache } from '#cms/apollo'
import { SocketReconnectedContext } from '#cms/apollo/socket-reconnected.js'
import { toWsUrl } from '#utils/to-ws-url.js'

import {
  DEFAULT_GRAPHQL_URL,
  EditorContentSourceContext,
  editorContentSource,
} from './editor-content-source.js'

export interface ApolloClientProviderProps {
  graphqlUrl?: string
}

interface ErrorEntry {
  message: string
  extensions?: Record<string, unknown> | null
}

function hasUnauthenticatedEntry(errors: readonly ErrorEntry[]) {
  return errors.some(
    (entry) =>
      entry.extensions?.['code'] === UNAUTHENTICATED_CODE ||
      entry.message === UNAUTHENTICATED_MESSAGE,
  )
}

function isUnauthenticated(error: unknown) {
  if (CombinedGraphQLErrors.is(error)) {
    return hasUnauthenticatedEntry(error.errors)
  }
  if (CombinedProtocolErrors.is(error)) {
    return hasUnauthenticatedEntry(error.errors)
  }
  return false
}

/** Every connect after the first is a reconnect, after which subscription events from the gap are missing. */
function reconnectSignal(wsClient: WsClient) {
  const listeners = new Set<() => void>()
  let connections = 0
  wsClient.on('connected', () => {
    connections += 1
    if (connections > 1) for (const listener of listeners) listener()
  })
  return (listener: () => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
}

function createClient(uri: string) {
  const httpLink = new HttpLink({ uri, credentials: 'include' })

  const wsClient = createWsClient({
    url: toWsUrl(uri),
    keepAlive: 10_000,
    lazy: true,
  })
  const wsLink = new GraphQLWsLink(wsClient)

  const link = ApolloLink.split(
    ({ query }) => {
      const def = getMainDefinition(query)
      return (
        def.kind === 'OperationDefinition' && def.operation === 'subscription'
      )
    },
    wsLink,
    httpLink,
  )

  const errorLink = new ErrorLink(({ error }) => {
    if (isUnauthenticated(error)) void reportPossibleSessionExpiry()
  })

  const client = new ApolloClient({
    link: ApolloLink.from([errorLink, link]),
    cache: createCmsCache(),
  })

  return { client, wsClient, onReconnected: reconnectSignal(wsClient) }
}

export function ApolloClientProvider({
  graphqlUrl,
  children,
}: PropsWithChildren<ApolloClientProviderProps>) {
  const uri = graphqlUrl ?? DEFAULT_GRAPHQL_URL
  const { client, wsClient, onReconnected } = useMemo(
    () => createClient(uri),
    [uri],
  )
  const contentSource = useMemo(() => editorContentSource(uri), [uri])

  const restartWs = useCallback(() => {
    wsClient.terminate()
  }, [wsClient])
  useOnSessionTokenRotation(restartWs)

  return (
    <ApolloProvider client={client}>
      <SocketReconnectedContext value={onReconnected}>
        <EditorContentSourceContext value={contentSource}>
          {children}
        </EditorContentSourceContext>
      </SocketReconnectedContext>
    </ApolloProvider>
  )
}
