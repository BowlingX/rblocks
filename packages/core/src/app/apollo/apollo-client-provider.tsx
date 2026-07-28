'use client'

import { type PropsWithChildren, useCallback, useMemo } from 'react'

import {
  ApolloClient,
  ApolloLink,
  CombinedGraphQLErrors,
  CombinedProtocolErrors,
  HttpLink,
  InMemoryCache,
} from '@apollo/client'
import { ErrorLink } from '@apollo/client/link/error'
import { GraphQLWsLink } from '@apollo/client/link/subscriptions'
import { ApolloProvider } from '@apollo/client/react'
import { getMainDefinition } from '@apollo/client/utilities'
import { createClient as createWsClient } from 'graphql-ws'

import { useOnSessionTokenRotation } from '#app/auth/use-session-token-rotation.js'
import { reportPossibleSessionExpiry } from '#app/session-expired'
import { UNAUTHENTICATED_CODE, UNAUTHENTICATED_MESSAGE } from '#auth-actions'
import { publishTypePolicy } from '#cms/publish/publish-cache-policy.js'
import { toWsUrl } from '#utils/to-ws-url.js'

export interface ApolloClientProviderProps {
  graphqlUrl?: string
}

const PUBLISH_OP_VARIANTS = [
  'PublishOperationAdd',
  'PublishOperationMove',
  'PublishOperationRenameSlug',
  'PublishOperationUpdateMetadata',
  'PublishOperationDelete',
  'PublishOperationPublishContent',
  'PublishOperationUnpublish',
] as const

interface NodesConnection {
  nodes?: unknown[]
}

function mergeNodesConnection(
  existing: NodesConnection | undefined,
  incoming: NodesConnection,
  { args }: { args: Record<string, unknown> | null },
): NodesConnection {
  if (!existing || !args?.['after']) return incoming
  return {
    ...incoming,
    nodes: [...(existing.nodes ?? []), ...(incoming.nodes ?? [])],
  }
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
    cache: new InMemoryCache({
      possibleTypes: {
        DocumentTree: ['DocumentFolder', 'PageNode'],
        SymbolTree: ['SymbolFolder', 'Symbol'],
        TemplateTree: ['TemplateFolder', 'Template'],
        AuditLog: ['AuditPublishDetail', 'AuditTemplateDetail'],
        PublishOperation: [...PUBLISH_OP_VARIANTS],
        Asset: ['ImageAsset', 'VideoAsset', 'FileAsset'],
        AssetTree: ['AssetFolder', 'AssetNode'],
      },
      typePolicies: {
        ImageAsset: { keyFields: ['rowId'] },
        VideoAsset: { keyFields: ['rowId'] },
        FileAsset: { keyFields: ['rowId'] },
        AssetFolder: { keyFields: ['rowId'] },
        AssetNode: { keyFields: ['rowId'] },
        DocumentFolder: { keyFields: ['rowId'] },
        PageNode: { keyFields: ['rowId'] },
        SymbolFolder: { keyFields: ['rowId'] },
        Symbol: { keyFields: ['rowId'] },
        TemplateFolder: { keyFields: ['rowId'] },
        Template: { keyFields: ['rowId'] },
        Document: {
          keyFields: ['rowId'],
          fields: {
            documentPublishHistories: {
              keyArgs: ['orderBy', 'condition'],
              merge: mergeNodesConnection,
            },
          },
        },
        DocumentPublishHistory: { keyFields: ['rowId'] },
        OrphanedDocument: { keyFields: ['nodeId'] },
        Publish: publishTypePolicy,
        Query: {
          fields: {
            orphanedDocuments: { keyArgs: [], merge: mergeNodesConnection },
            assetFolderNodes: {
              keyArgs: ['pParentId', 'pSort', 'pDesc', 'pCategory'],
              merge: mergeNodesConnection,
            },
            assetSearchNodes: {
              keyArgs: ['pSearch', 'pSort', 'pDesc', 'pCategory'],
              merge: mergeNodesConnection,
            },
          },
        },
        ...Object.fromEntries(
          PUBLISH_OP_VARIANTS.map((t) => [t, { keyFields: ['rowId'] }]),
        ),
      },
    }),
  })

  return { client, wsClient }
}

export function ApolloClientProvider({
  graphqlUrl,
  children,
}: PropsWithChildren<ApolloClientProviderProps>) {
  const { client, wsClient } = useMemo(
    () => createClient(graphqlUrl ?? '/api/graphql'),
    [graphqlUrl],
  )

  const restartWs = useCallback(() => {
    wsClient.terminate()
  }, [wsClient])
  useOnSessionTokenRotation(restartWs)

  return <ApolloProvider client={client}>{children}</ApolloProvider>
}
