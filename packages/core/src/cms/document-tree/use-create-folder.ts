import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

import { ROOT_SUBTREE_VARS, throwFolderCreateError } from '#cms/tree-core'

import { AddFolderMutation, FetchSubtreeQuery } from './operations.js'
import { useNextOrderIndex } from './use-next-order-index.js'

interface CreateFolderInput {
  name: string
  parentId?: string | null
}

interface CreateFolderResult {
  documentTreeRowId: string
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
          { query: FetchSubtreeQuery, variables: ROOT_SUBTREE_VARS },
        ],
        awaitRefetchQueries: true,
      }).catch((error) => throwFolderCreateError(error, input.name))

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
