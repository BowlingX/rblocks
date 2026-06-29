'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

import type { PublishTreeKind } from '#gql/graphql.js'

import {
  RestoreDeletedSymbolNodeMutation,
  RestoreDeletedTemplateNodeMutation,
  RestoreDeletedTreeNodeMutation,
  RestoreDocumentContentMutation,
} from './operations.js'

interface RestoreDeletedInput {
  tree: PublishTreeKind
  nodeId: string
  targetParentId?: string | null
  newSlug?: string | null
  restoreToRoot?: boolean
}

const REFETCH_AFTER_RESTORE = ['OrphanedDocuments', 'DraftPublish']

export function useRestoreActions() {
  const [restoreTree] = useMutation(RestoreDeletedTreeNodeMutation)
  const [restoreSymbol] = useMutation(RestoreDeletedSymbolNodeMutation)
  const [restoreTemplate] = useMutation(RestoreDeletedTemplateNodeMutation)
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
    }: RestoreDeletedInput) => {
      const variables = {
        nodeId,
        targetParentId: targetParentId ?? null,
        newSlug: newSlug ?? null,
        restoreToRoot,
      }
      const options = { variables, refetchQueries: REFETCH_AFTER_RESTORE }
      if (tree === 'symbol') {
        await restoreSymbol(options)
      } else if (tree === 'template') {
        await restoreTemplate({
          variables: {
            nodeId,
            targetParentId: targetParentId ?? null,
            newSlug: newSlug ?? null,
          },
          refetchQueries: REFETCH_AFTER_RESTORE,
        })
      } else {
        await restoreTree(options)
      }
    },
    [restoreSymbol, restoreTemplate, restoreTree],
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
