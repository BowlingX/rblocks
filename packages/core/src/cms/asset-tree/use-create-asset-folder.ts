'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

import type { AssetTreeRowFragment as AssetTreeRow } from '#gql/graphql.js'

import {
  requireCreatedRowId,
  throwFolderCreateError,
  useNextOrderIndex,
} from '#cms/tree-core'
import { slugifyOrRandom } from '#editor/create-node/slugify.js'

import {
  AddAssetFolderMutation,
  FetchAssetFolderSubtreeQuery,
} from './operations.js'

const ROOT_VARS = { rootId: null }

function readRows(data: unknown): AssetTreeRow[] {
  const conn = (
    data as { assetFolderSubtree?: { nodes?: readonly unknown[] } } | null
  )?.assetFolderSubtree
  return (conn?.nodes ?? []) as unknown as AssetTreeRow[]
}

interface CreateAssetFolderInput {
  name: string
  parentId?: string | null
}

interface CreateAssetFolderResult {
  assetTreeRowId: string
}

export function useCreateAssetFolder() {
  const [addFolderMutation] = useMutation(AddAssetFolderMutation)
  const nextOrderIndex = useNextOrderIndex(
    FetchAssetFolderSubtreeQuery,
    readRows,
    ROOT_VARS,
  )

  return useCallback(
    async (input: CreateAssetFolderInput): Promise<CreateAssetFolderResult> => {
      const parentId = input.parentId ?? null

      const result = await addFolderMutation({
        variables: {
          parentId,
          slug: slugifyOrRandom(input.name),
          name: input.name,
          orderIndex: nextOrderIndex(parentId),
        },
        refetchQueries: [
          {
            query: FetchAssetFolderSubtreeQuery,
            variables: { rootId: parentId },
          },
        ],
        awaitRefetchQueries: true,
      }).catch((error) => throwFolderCreateError(error, input.name))

      const rowId = requireCreatedRowId(
        result.data?.addAssetNode?.result as
          | { rowId?: string }
          | null
          | undefined,
        'addAssetNode',
      )
      return { assetTreeRowId: rowId }
    },
    [addFolderMutation, nextOrderIndex],
  )
}
