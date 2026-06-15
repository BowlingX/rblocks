import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

import { ErrorCode } from '#errors'

import { FolderNameConflictError } from './folder-errors.js'
import { hasGraphQLErrorCode } from './has-graphql-error-code.js'
import { AddFolderMutation, FetchSubtreeQuery } from './operations.js'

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

  return useCallback(
    async (input: CreateFolderInput): Promise<CreateFolderResult> => {
      const treeParentId = input.parentId ?? null

      const result = await addFolderMutation({
        variables: { parentId: treeParentId, name: input.name },
        refetchQueries: [
          { query: FetchSubtreeQuery, variables: { rootId: treeParentId } },
        ],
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
    [addFolderMutation],
  )
}
