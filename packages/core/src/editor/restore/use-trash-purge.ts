'use client'

import { useCallback } from 'react'

import type { TreeKind } from '#gql/graphql.js'

import { type OrphanedDocumentRow, useRestoreActions } from '#cms/restore'
import { useFailureToast } from '#errors/use-failure-toast.js'

import { messages } from './restore-deleted-dialog.lang.js'

/** Permanent deletion for the trash of `tree`. */
export function useTrashPurge(tree: TreeKind) {
  const { purgeDeletedNode, emptyTrash } = useRestoreActions()
  const fail = useFailureToast(messages.purgeFailed)

  const purgeNode = useCallback(
    async ({ nodeId }: OrphanedDocumentRow) => {
      if (!nodeId) return
      try {
        await purgeDeletedNode(tree, nodeId)
      } catch (error) {
        fail(error)
      }
    },
    [tree, purgeDeletedNode, fail],
  )

  const emptyAll = useCallback(async () => {
    try {
      await emptyTrash(tree)
    } catch (error) {
      fail(error)
    }
  }, [tree, emptyTrash, fail])

  return { purgeNode, emptyAll }
}
