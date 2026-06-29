import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

import type { FragmentType } from '#gql/fragment-masking.js'
import type {
  AddTreeNodeMutation as AddTreeNodeMutationResult,
  DocumentTreeRowFragment as DocumentTreeRow,
} from '#gql/graphql.js'

import { encodeBlankDocBase64 } from '#cms/encode-doc.js'
import { hasGraphQLErrorCode, SlugConflictError } from '#cms/tree-core'
import { ErrorCode } from '#errors'

import {
  AddTreeNodeMutation,
  CreateDocumentMutation,
  DocumentTreeRowFragment,
  FetchSubtreeQuery,
} from './operations.js'
import { useNextOrderIndex } from './use-next-order-index.js'

type DocumentTreeRowRef = FragmentType<typeof DocumentTreeRowFragment>

function unmaskRow(ref: DocumentTreeRowRef): DocumentTreeRow {
  return ref as unknown as DocumentTreeRow
}

function isSlugConflict(error: unknown) {
  return hasGraphQLErrorCode(error, ErrorCode.SlugConflict)
}

interface CreateDocumentInput {
  name: string
  slug: string
  parentId?: string | null
  type?: string | null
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

/**
 * Creates a Yjs document row plus a document-tree node pointing at it. The
 * client mints the UUID up front so the Hocuspocus room name is known before
 * either mutation resolves. Throws `SlugConflictError` when the slug collides
 * with a sibling.
 */
export function useCreateDocument() {
  const [createDocumentMutation] = useMutation(CreateDocumentMutation)
  const [addTreeNodeMutation] = useMutation(AddTreeNodeMutation)
  const nextOrderIndex = useNextOrderIndex()

  return useCallback(
    async (input: CreateDocumentInput): Promise<CreateDocumentResult> => {
      const documentId = crypto.randomUUID()
      const treeParentId = input.parentId ?? null

      await createDocumentMutation({
        variables: {
          rowId: documentId,
          data: encodeBlankDocBase64(input.type),
        },
      })

      const result = await addTreeNodeMutation({
        variables: buildAddTreeNodeVariables(
          input,
          documentId,
          treeParentId,
          nextOrderIndex(treeParentId),
        ),
        refetchQueries: [
          { query: FetchSubtreeQuery, variables: { rootId: treeParentId } },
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
    [createDocumentMutation, addTreeNodeMutation, nextOrderIndex],
  )
}

function buildAddTreeNodeVariables(
  input: CreateDocumentInput,
  documentId: string,
  treeParentId: string | null,
  orderIndex: string,
) {
  return {
    parentId: treeParentId,
    slug: input.slug,
    orderIndex,
    documentId,
    name: input.name,
    type: input.type ?? null,
  }
}

function readCreatedRow(result: {
  data?: AddTreeNodeMutationResult | null
}): DocumentTreeRow {
  const ref = result.data?.addTreeNode?.result
  if (!ref) throw new Error('addTreeNode returned no result')
  return unmaskRow(ref)
}
