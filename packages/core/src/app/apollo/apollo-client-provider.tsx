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
import { createClient as createWsClient } from 'graphql-ws'

import { useOnSessionTokenRotation } from '#app/auth/use-session-token-rotation.js'
import { reportPossibleSessionExpiry } from '#app/session-expired'
import { UNAUTHENTICATED_CODE, UNAUTHENTICATED_MESSAGE } from '#auth-actions'
import { createCmsCache } from '#cms/apollo'
import { SocketConnectedContext } from '#cms/apollo/socket-connected.js'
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

  return { client, wsClient }
}

export function ApolloClientProvider({
  graphqlUrl,
  children,
}: PropsWithChildren<ApolloClientProviderProps>) {
  const uri = graphqlUrl ?? DEFAULT_GRAPHQL_URL
  const { client, wsClient } = useMemo(() => createClient(uri), [uri])
  const contentSource = useMemo(() => editorContentSource(uri), [uri])

  const restartWs = useCallback(() => {
    wsClient.terminate()
  }, [wsClient])
  useOnSessionTokenRotation(restartWs)
  const onSocketConnected = useCallback(
    (listener: () => void) => wsClient.on('connected', listener),
    [wsClient],
  )

  return (
    <ApolloProvider client={client}>
      <SocketConnectedContext value={onSocketConnected}>
        <EditorContentSourceContext value={contentSource}>
          {children}
        </EditorContentSourceContext>
      </SocketConnectedContext>
    </ApolloProvider>
  )
}
