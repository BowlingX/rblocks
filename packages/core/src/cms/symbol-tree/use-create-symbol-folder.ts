'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

import type { SymbolTreeRowFragment as SymbolTreeRow } from '#gql/graphql.js'

import {
  requireCreatedRowId,
  throwFolderCreateError,
  useNextOrderIndex,
} from '#cms/tree-core'

import {
  AddSymbolFolderMutation,
  FetchSymbolSubtreeQuery,
} from './operations.js'

const ROOT_VARS = { rootId: null }

function readRows(data: unknown): SymbolTreeRow[] {
  const conn = (
    data as { fetchSymbolSubtree?: { nodes?: readonly unknown[] } } | null
  )?.fetchSymbolSubtree
  return (conn?.nodes ?? []) as unknown as SymbolTreeRow[]
}

interface CreateSymbolFolderInput {
  name: string
  slug: string
  parentId?: string | null
}

interface CreateSymbolFolderResult {
  symbolTreeRowId: string
}

export function useCreateSymbolFolder() {
  const [addFolderMutation] = useMutation(AddSymbolFolderMutation)
  const nextOrderIndex = useNextOrderIndex(
    FetchSymbolSubtreeQuery,
    readRows,
    ROOT_VARS,
  )

  return useCallback(
    async (
      input: CreateSymbolFolderInput,
    ): Promise<CreateSymbolFolderResult> => {
      const parentId = input.parentId ?? null

      const result = await addFolderMutation({
        variables: {
          parentId,
          slug: input.slug,
          name: input.name,
          orderIndex: nextOrderIndex(parentId),
        },
        refetchQueries: [
          { query: FetchSymbolSubtreeQuery, variables: { rootId: parentId } },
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
