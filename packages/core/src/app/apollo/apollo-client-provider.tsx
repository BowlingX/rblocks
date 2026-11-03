'use client'

import { type PropsWithChildren, useCallback, useEffect, useMemo } from 'react'

import { ApolloClient, ApolloLink } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'

import { useOnSessionTokenRotation } from '#app/auth/use-session-token-rotation.js'
import { onSessionRenewed } from '#app/session-expired/session-recovery.js'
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
import { sessionRecoveryLink } from './session-recovery-link.js'

export interface ApolloClientProviderProps {
  graphqlUrl?: string
}

function createClient(uri: string) {
  const { link, wsClient } = createCmsLink(uri)

  const client = new ApolloClient({
    link: ApolloLink.from([sessionRecoveryLink(), link]),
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
  useEffect(() => onSessionRenewed(restartWs), [restartWs])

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
