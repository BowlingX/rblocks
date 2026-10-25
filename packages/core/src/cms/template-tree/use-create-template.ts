'use client'

import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'

import { encodeBlankDocBase64 } from '#cms/encode-doc.js'
import {
  ROOT_SUBTREE_VARS,
  hasGraphQLErrorCode,
  SlugConflictError,
} from '#cms/tree-core'
import { ErrorCode } from '#errors'

import {
  CreateTemplateWithDocumentMutation,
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

type CreatedTemplateRow = { rowId?: string; slug?: string } | null | undefined

const refuseSlugConflict = (slug: string) => (error: unknown) => {
  if (hasGraphQLErrorCode(error, ErrorCode.SlugConflict)) {
    throw new SlugConflictError(slug)
  }
  throw error
}

function createdTemplate(
  row: CreatedTemplateRow,
  documentId: string,
  slug: string,
) {
  if (!row?.rowId) {
    throw new Error('createTemplateWithDocument returned no result')
  }
  return { templateTreeRowId: row.rowId, documentId, slug: row.slug ?? slug }
}

export function useCreateTemplate() {
  const client = useApolloClient()

  return useCallback(
    async ({
      name,
      slug,
      parentId = null,
      type = null,
    }: CreateTemplateInput): Promise<CreateTemplateResult> => {
      const documentId = crypto.randomUUID()
      const result = await client
        .mutate({
          mutation: CreateTemplateWithDocumentMutation,
          variables: {
            documentId,
            parentId,
            data: encodeBlankDocBase64(type),
            slug,
            name,
          },
          refetchQueries: [
            { query: FetchTemplateSubtreeQuery, variables: ROOT_SUBTREE_VARS },
          ],
          awaitRefetchQueries: true,
        })
        .catch(refuseSlugConflict(slug))
      return createdTemplate(
        result.data?.created?.result as CreatedTemplateRow,
        documentId,
        slug,
      )
    },
    [client],
  )
}
