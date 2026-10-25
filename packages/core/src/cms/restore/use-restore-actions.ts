'use client'

import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'

import type { TreeKind } from '#gql/graphql.js'

import {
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

export function useRestoreActions() {
  const client = useApolloClient()

  const restoreDeletedNode = useCallback(
    async ({
      tree,
      nodeId,
      targetParentId,
      newSlug,
      restoreToRoot,
      newName,
    }: RestoreDeletedInput) => {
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
    [client],
  )

  const restoreContentVersion = useCallback(
    async (historyId: string, variantId?: string | null) => {
      await client.mutate({
        mutation: RestoreDocumentContentMutation,
        variables: { historyId, variantId: variantId ?? null },
      })
    },
    [client],
  )

  return { restoreDeletedNode, restoreContentVersion }
}
