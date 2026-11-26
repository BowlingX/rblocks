'use client'

import { useCallback } from 'react'

import type { TreeKind } from '#gql/graphql.js'

import {
  type OrphanedDocumentRow,
  canPurgeTree,
  useRestoreActions,
} from '#cms/restore'
import { useFailureToast } from '#errors/use-failure-toast.js'

import { messages } from './restore-deleted-dialog.lang.js'

/** Permanent deletion for a trash listing `trees`; `canEmpty` is false while one of them cannot be emptied. */
export function useTrashPurge(trees: TreeKind[]) {
  const { purgeDeletedNode, emptyTrash } = useRestoreActions()
  const fail = useFailureToast(messages.purgeFailed)

  const purgeNode = useCallback(
    async ({ tree, nodeId }: OrphanedDocumentRow) => {
      if (!nodeId || !canPurgeTree(tree)) return
      try {
        await purgeDeletedNode(tree, nodeId)
      } catch (error) {
        fail(error)
      }
    },
    [purgeDeletedNode, fail],
  )

  const emptyAll = useCallback(async () => {
    try {
      await emptyTrash(trees.filter((tree) => canPurgeTree(tree)))
    } catch (error) {
      fail(error)
    }
  }, [trees, emptyTrash, fail])

  return {
    purgeNode,
    emptyAll,
    canEmpty: trees.every((tree) => canPurgeTree(tree)),
  }
}
