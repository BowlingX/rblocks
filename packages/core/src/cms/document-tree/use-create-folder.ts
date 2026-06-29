import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

import { FolderNameConflictError, hasGraphQLErrorCode } from '#cms/tree-core'
import { ErrorCode } from '#errors'

import { AddFolderMutation, FetchSubtreeQuery } from './operations.js'
import { useNextOrderIndex } from './use-next-order-index.js'

interface CreateFolderInput {
  name: string
  parentId?: string | null
}

interface CreateFolderResult {
  documentTreeRowId: string
}

function isFolderNameConflict(error: unknown) {
  return hasGraphQLErrorCode(error, ErrorCode.FolderNameConflict)
}

export function useCreateFolder() {
  const [addFolderMutation] = useMutation(AddFolderMutation)
  const nextOrderIndex = useNextOrderIndex()

  return useCallback(
    async (input: CreateFolderInput): Promise<CreateFolderResult> => {
      const treeParentId = input.parentId ?? null

      const result = await addFolderMutation({
        variables: {
          parentId: treeParentId,
          name: input.name,
          orderIndex: nextOrderIndex(treeParentId),
        },
        refetchQueries: [
          { query: FetchSubtreeQuery, variables: { rootId: treeParentId } },
        ],
        awaitRefetchQueries: true,
      }).catch((error) => {
        if (isFolderNameConflict(error))
          throw new FolderNameConflictError(input.name)
        throw error
      })

      const rowId = (
        result.data?.addTreeNode?.result as
          | { rowId?: string }
          | null
          | undefined
      )?.rowId
      if (!rowId) throw new Error('addTreeNode returned no result')
      return { documentTreeRowId: rowId }
    },
    [addFolderMutation, nextOrderIndex],
  )
}
