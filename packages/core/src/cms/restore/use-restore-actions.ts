'use client'

import { useMemo } from 'react'

import type { ApolloClient } from '@apollo/client'

import { useApolloClient } from '@apollo/client/react'

import type { TreeKind } from '#gql/graphql.js'

import {
  EmptyAssetTrashMutation,
  PurgeDeletedAssetNodeMutation,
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
  asset: {
    node: PurgeDeletedAssetNodeMutation,
    all: EmptyAssetTrashMutation,
  },
} satisfies Partial<Record<TreeKind, unknown>>

type PurgeableTree = keyof typeof PURGE_DELETED

/** Whether deleted items of this tree can be deleted permanently. */
export function canPurgeTree(
  tree: TreeKind | null | undefined,
): tree is PurgeableTree {
  return tree != null && tree in PURGE_DELETED
}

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
    async purgeDeletedNode(tree: PurgeableTree, nodeId: string) {
      await client.mutate({
        mutation: PURGE_DELETED[tree].node,
        variables: { nodeId },
        refetchQueries: TRASH_QUERIES,
      })
    },
    async emptyTrash(trees: readonly PurgeableTree[]) {
      await Promise.all(
        trees.map((tree) =>
          client.mutate({ mutation: PURGE_DELETED[tree].all }),
        ),
      )
      await client.refetchQueries({ include: TRASH_QUERIES })
    },
  }
}

export function useRestoreActions() {
  const client = useApolloClient()
  return useMemo(() => restoreActions(client), [client])
}
