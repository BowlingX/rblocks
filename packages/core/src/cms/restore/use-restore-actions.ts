'use client'

import { useMemo } from 'react'

import type { ApolloClient } from '@apollo/client'

import { useApolloClient } from '@apollo/client/react'

import type { TreeKind } from '#gql/graphql.js'

import {
  EmptyAssetTrashMutation,
  EmptyDocumentTrashMutation,
  EmptySymbolTrashMutation,
  EmptyTemplateTrashMutation,
  PurgeDeletedAssetNodeMutation,
  PurgeDeletedSymbolNodeMutation,
  PurgeDeletedTemplateNodeMutation,
  PurgeDeletedTreeNodeMutation,
  RestoreDeletedAssetNodeMutation,
  RestoreDeletedSymbolNodeMutation,
  RestoreDeletedTemplateNodeMutation,
  RestoreDeletedTreeNodeMutation,
  RestoreDocumentContentMutation,
} from './operations.js'

interface RestoreDeletedInput {
  tree: TreeKind
  nodeId: string
  targetParentId?: string | null
  newSlug?: string | null
  restoreToRoot?: boolean
  newName?: string | null
}

const REFETCH_AFTER_RESTORE: Record<TreeKind, string[]> = {
  document: ['OrphanedDocuments', 'DraftPublish'],
  symbol: ['OrphanedDocuments', 'DraftPublish'],
  template: ['OrphanedDocuments'],
  asset: ['OrphanedDocuments', 'AssetFolderNodes', 'AssetSearchNodes'],
}

const RESTORE_DELETED = {
  document: RestoreDeletedTreeNodeMutation,
  symbol: RestoreDeletedSymbolNodeMutation,
  template: RestoreDeletedTemplateNodeMutation,
  asset: RestoreDeletedAssetNodeMutation,
} satisfies Record<TreeKind, unknown>

const PURGE_DELETED = {
  document: {
    node: PurgeDeletedTreeNodeMutation,
    all: EmptyDocumentTrashMutation,
  },
  symbol: {
    node: PurgeDeletedSymbolNodeMutation,
    all: EmptySymbolTrashMutation,
  },
  template: {
    node: PurgeDeletedTemplateNodeMutation,
    all: EmptyTemplateTrashMutation,
  },
  asset: {
    node: PurgeDeletedAssetNodeMutation,
    all: EmptyAssetTrashMutation,
  },
} satisfies Record<TreeKind, unknown>

const TRASH_QUERIES = ['OrphanedDocuments']

function restoreActions(client: ApolloClient) {
  return {
    async restoreDeletedNode({
      tree,
      nodeId,
      targetParentId,
      newSlug,
      restoreToRoot,
      newName,
    }: RestoreDeletedInput) {
      await client.mutate({
        mutation: RESTORE_DELETED[tree],
        variables: {
          nodeId,
          targetParentId: targetParentId ?? null,
          newSlug: newSlug ?? null,
          restoreToRoot,
          newName: newName ?? null,
        },
        refetchQueries: REFETCH_AFTER_RESTORE[tree],
      })
    },
    async restoreContentVersion(historyId: string, variantId?: string | null) {
      await client.mutate({
        mutation: RestoreDocumentContentMutation,
        variables: { historyId, variantId: variantId ?? null },
      })
    },
    async purgeDeletedNode(tree: TreeKind, nodeId: string) {
      await client.mutate({
        mutation: PURGE_DELETED[tree].node,
        variables: { nodeId },
        refetchQueries: TRASH_QUERIES,
      })
    },
    async emptyTrash(tree: TreeKind) {
      await client.mutate({
        mutation: PURGE_DELETED[tree].all,
        refetchQueries: TRASH_QUERIES,
      })
    },
  }
}

export function useRestoreActions() {
  const client = useApolloClient()
  return useMemo(() => restoreActions(client), [client])
}
