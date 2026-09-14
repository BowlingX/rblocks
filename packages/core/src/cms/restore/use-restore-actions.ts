'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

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

export function useRestoreActions() {
  const [restoreTree] = useMutation(RestoreDeletedTreeNodeMutation)
  const [restoreSymbol] = useMutation(RestoreDeletedSymbolNodeMutation)
  const [restoreTemplate] = useMutation(RestoreDeletedTemplateNodeMutation)
  const [restoreAsset] = useMutation(RestoreDeletedAssetNodeMutation)
  const [restoreContent, { loading: restoringContent }] = useMutation(
    RestoreDocumentContentMutation,
  )

  const restoreDeletedNode = useCallback(
    async ({
      tree,
      nodeId,
      targetParentId,
      newSlug,
      restoreToRoot,
      newName,
    }: RestoreDeletedInput) => {
      const options = {
        variables: {
          nodeId,
          targetParentId: targetParentId ?? null,
          newSlug: newSlug ?? null,
          restoreToRoot,
          newName: newName ?? null,
        },
        refetchQueries: REFETCH_AFTER_RESTORE[tree],
      }
      const restore = {
        document: restoreTree,
        symbol: restoreSymbol,
        template: restoreTemplate,
        asset: restoreAsset,
      }[tree]
      await restore(options)
    },
    [restoreAsset, restoreSymbol, restoreTemplate, restoreTree],
  )

  const restoreContentVersion = useCallback(
    async (historyId: string, variantId?: string | null) => {
      await restoreContent({
        variables: { historyId, variantId: variantId ?? null },
      })
    },
    [restoreContent],
  )

  return {
    restoreDeletedNode,
    restoreContentVersion,
    restoringContent,
  }
}
