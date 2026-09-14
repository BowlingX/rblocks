'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

import type { TemplateTreeRowFragment as TemplateTreeRow } from '#gql/graphql.js'

import {
  requireCreatedRowId,
  throwFolderCreateError,
  useNextOrderIndex,
} from '#cms/tree-core'
import { slugifyOrRandom } from '#editor/create-node/slugify.js'

import {
  AddTemplateFolderMutation,
  FetchTemplateSubtreeQuery,
} from './operations.js'

const ROOT_VARS = { rootId: null }

function readRows(data: unknown): TemplateTreeRow[] {
  const conn = (
    data as { fetchTemplateSubtree?: { nodes?: readonly unknown[] } } | null
  )?.fetchTemplateSubtree
  return (conn?.nodes ?? []) as unknown as TemplateTreeRow[]
}

interface CreateTemplateFolderInput {
  name: string
  parentId?: string | null
}

interface CreateTemplateFolderResult {
  templateTreeRowId: string
}

export function useCreateTemplateFolder() {
  const [addFolderMutation] = useMutation(AddTemplateFolderMutation)
  const nextOrderIndex = useNextOrderIndex(
    FetchTemplateSubtreeQuery,
    readRows,
    ROOT_VARS,
  )

  return useCallback(
    async (
      input: CreateTemplateFolderInput,
    ): Promise<CreateTemplateFolderResult> => {
      const parentId = input.parentId ?? null

      const result = await addFolderMutation({
        variables: {
          parentId,
          slug: slugifyOrRandom(input.name),
          name: input.name,
          orderIndex: nextOrderIndex(parentId),
        },
        refetchQueries: [
          { query: FetchTemplateSubtreeQuery, variables: { rootId: parentId } },
        ],
        awaitRefetchQueries: true,
      }).catch((error) => throwFolderCreateError(error, input.name))

      const rowId = requireCreatedRowId(
        result.data?.addTemplateNode?.result as
          | { rowId?: string }
          | null
          | undefined,
        'addTemplateNode',
      )
      return { templateTreeRowId: rowId }
    },
    [addFolderMutation, nextOrderIndex],
  )
}
