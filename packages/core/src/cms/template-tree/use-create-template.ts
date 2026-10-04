'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

import { encodeBlankDocBase64 } from '#cms/encode-doc.js'
import {
  ROOT_SUBTREE_VARS,
  hasGraphQLErrorCode,
  SlugConflictError,
  useNextOrderIndex,
} from '#cms/tree-core'
import { ErrorCode } from '#errors'

import { templateTreeDescriptor } from './descriptor.js'
import {
  AddTemplateNodeMutation,
  CreateTemplateDocumentMutation,
  FetchTemplateSubtreeQuery,
} from './operations.js'

interface CreateTemplateInput {
  name: string
  slug: string
  parentId?: string | null
  type?: string | null
}

interface CreateTemplateResult {
  templateTreeRowId: string
  documentId: string
  slug: string
}

export function useCreateTemplate() {
  const [createDocumentMutation] = useMutation(CreateTemplateDocumentMutation)
  const [addTemplateNodeMutation] = useMutation(AddTemplateNodeMutation)
  const nextOrderIndex = useNextOrderIndex(templateTreeDescriptor)

  return useCallback(
    async (input: CreateTemplateInput): Promise<CreateTemplateResult> => {
      const documentId = crypto.randomUUID()
      const parentId = input.parentId ?? null

      await createDocumentMutation({
        variables: {
          rowId: documentId,
          data: encodeBlankDocBase64(input.type ?? null),
        },
      })

      const result = await addTemplateNodeMutation({
        variables: {
          parentId,
          slug: input.slug,
          name: input.name,
          documentId,
          nodeType: 'template',
          orderIndex: nextOrderIndex(parentId),
        },
        refetchQueries: [
          { query: FetchTemplateSubtreeQuery, variables: ROOT_SUBTREE_VARS },
        ],
        awaitRefetchQueries: true,
      }).catch((error) => {
        if (hasGraphQLErrorCode(error, ErrorCode.SlugConflict)) {
          throw new SlugConflictError(input.slug)
        }
        throw error
      })

      const row = result.data?.created?.result as
        | { rowId?: string; slug?: string }
        | null
        | undefined
      if (!row?.rowId) throw new Error('addTemplateNode returned no result')
      return {
        templateTreeRowId: row.rowId,
        documentId,
        slug: row.slug ?? input.slug,
      }
    },
    [createDocumentMutation, addTemplateNodeMutation, nextOrderIndex],
  )
}
