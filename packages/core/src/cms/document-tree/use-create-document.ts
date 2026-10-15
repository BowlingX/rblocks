import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

import type { FragmentType } from '#gql/fragment-masking.js'
import type {
  CreatePageWithDocumentMutation as CreatePageResult,
  DocumentTreeRowFragment as DocumentTreeRow,
} from '#gql/graphql.js'

import { encodeBlankDocBase64 } from '#cms/encode-doc.js'
import {
  ROOT_SUBTREE_VARS,
  isSlugConflict,
  SlugConflictError,
  useNextOrderIndex,
} from '#cms/tree-core'

import { documentTreeDescriptor } from './descriptor.js'
import {
  CreatePageWithDocumentMutation,
  DocumentTreeRowFragment,
  FetchSubtreeQuery,
} from './operations.js'

type DocumentTreeRowRef = FragmentType<typeof DocumentTreeRowFragment>

function unmaskRow(ref: DocumentTreeRowRef): DocumentTreeRow {
  return ref as unknown as DocumentTreeRow
}

interface CreateDocumentInput {
  name: string
  slug: string
  parentId?: string | null
  type?: string | null
  templateId?: string | null
}

interface CreateDocumentResult {
  documentTreeRowId: string
  documentId: string
  slug: string
}

function rethrowAsSlugConflict(error: unknown, slug: string): never {
  if (isSlugConflict(error)) throw new SlugConflictError(slug)
  throw error
}

/** A template seeds the content and the page type; otherwise a blank document of `type`. */
function seedVariables(input: CreateDocumentInput) {
  if (input.templateId) return { templateId: input.templateId }
  const type = input.type ?? null
  return { data: encodeBlankDocBase64(type), type }
}

/**
 * Creates a Yjs document row plus a document-tree node pointing at it in one
 * mutation. The client mints the UUID up front so the Hocuspocus room name is
 * known before it resolves. Throws `SlugConflictError` when the slug collides
 * with a sibling.
 */
export function useCreateDocument() {
  const [createPageMutation] = useMutation(CreatePageWithDocumentMutation)
  const nextOrderIndex = useNextOrderIndex(documentTreeDescriptor)

  return useCallback(
    async (input: CreateDocumentInput): Promise<CreateDocumentResult> => {
      const documentId = crypto.randomUUID()
      const parentId = input.parentId ?? null

      const result = await createPageMutation({
        variables: {
          documentId,
          parentId,
          slug: input.slug,
          name: input.name,
          orderIndex: nextOrderIndex(parentId),
          ...seedVariables(input),
        },
        refetchQueries: [
          { query: FetchSubtreeQuery, variables: ROOT_SUBTREE_VARS },
        ],
        awaitRefetchQueries: true,
      }).catch((error) => rethrowAsSlugConflict(error, input.slug))

      const row = readCreatedRow(result)
      return {
        documentTreeRowId: row.rowId,
        documentId,
        slug: row.slug ?? input.slug,
      }
    },
    [createPageMutation, nextOrderIndex],
  )
}

function readCreatedRow(result: {
  data?: CreatePageResult | null
}): DocumentTreeRow {
  const ref = result.data?.created?.result
  if (!ref) throw new Error('createPageWithDocument returned no result')
  return unmaskRow(ref)
}
