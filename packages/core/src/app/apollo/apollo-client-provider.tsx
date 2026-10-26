'use client'

import { type PropsWithChildren, useCallback, useMemo } from 'react'

import {
  ApolloClient,
  ApolloLink,
  CombinedGraphQLErrors,
  CombinedProtocolErrors,
} from '@apollo/client'
import { ErrorLink } from '@apollo/client/link/error'
import { ApolloProvider } from '@apollo/client/react'

import { useOnSessionTokenRotation } from '#app/auth/use-session-token-rotation.js'
import { reportPossibleSessionExpiry } from '#app/session-expired'
import { UNAUTHENTICATED_CODE, UNAUTHENTICATED_MESSAGE } from '#auth-actions'
import { createCmsCache } from '#cms/apollo'
import { createCmsLink } from '#cms/apollo/cms-link.js'
import {
  reconnectSignal,
  SocketReconnectedContext,
} from '#cms/apollo/socket-reconnected.js'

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
  const { link, wsClient } = createCmsLink(uri)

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
