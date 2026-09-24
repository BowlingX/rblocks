'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

import {
  ROOT_SUBTREE_VARS,
  requireCreatedRowId,
  throwFolderCreateError,
} from '#cms/tree-core'

import {
  AddSymbolFolderMutation,
  FetchSymbolSubtreeQuery,
} from './operations.js'
import { useNextOrderIndex } from './use-next-order-index.js'

interface CreateSymbolFolderInput {
  name: string
  parentId?: string | null
}

interface CreateSymbolFolderResult {
  symbolTreeRowId: string
}

export function useCreateSymbolFolder() {
  const [addFolderMutation] = useMutation(AddSymbolFolderMutation)
  const nextOrderIndex = useNextOrderIndex()

  return useCallback(
    async (
      input: CreateSymbolFolderInput,
    ): Promise<CreateSymbolFolderResult> => {
      const parentId = input.parentId ?? null

      const result = await addFolderMutation({
        variables: {
          parentId,
          name: input.name,
          orderIndex: nextOrderIndex(parentId),
        },
        refetchQueries: [
          { query: FetchSymbolSubtreeQuery, variables: ROOT_SUBTREE_VARS },
        ],
        awaitRefetchQueries: true,
      }).catch((error) => throwFolderCreateError(error, input.name))

      const rowId = requireCreatedRowId(
        result.data?.addSymbolNode?.result as
          | { rowId?: string }
          | null
          | undefined,
        'addSymbolNode',
      )
      return { symbolTreeRowId: rowId }
    },
    [addFolderMutation, nextOrderIndex],
  )
}
