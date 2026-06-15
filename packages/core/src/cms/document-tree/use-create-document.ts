import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'
import { generateKeyBetween } from 'fractional-indexing'
import * as Y from 'yjs'

import type { FragmentType } from '#gql/fragment-masking.js'
import type {
  AddTreeNodeMutation as AddTreeNodeMutationResult,
  DocumentTreeRowFragment as DocumentTreeRow,
} from '#gql/graphql.js'

import { ErrorCode } from '#errors'
import { makeYDoc } from '#yjs'

import { hasGraphQLErrorCode } from './has-graphql-error-code.js'
import {
  AddTreeNodeMutation,
  CreateDocumentMutation,
  DocumentTreeRowFragment,
  FetchSubtreeQuery,
} from './operations.js'
import { SlugConflictError } from './tree-errors.js'

function encodeDocBase64(type?: string | null) {
  using ydoc = makeYDoc()
  if (type) {
    ydoc.getMap<unknown>('meta').set('type', type)
  }
  const update = Y.encodeStateAsUpdate(ydoc)
  let binary = ''
  for (const byte of update) binary += String.fromCodePoint(byte)
  return btoa(binary)
}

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

  return useCallback(
    async (input: CreateDocumentInput): Promise<CreateDocumentResult> => {
      const documentId = crypto.randomUUID()
      const treeParentId = input.parentId ?? null

      await createDocumentMutation({
        variables: { rowId: documentId, data: encodeDocBase64(input.type) },
      })

      const result = await addTreeNodeMutation({
        variables: buildAddTreeNodeVariables(input, documentId, treeParentId),
        refetchQueries: [
          { query: FetchSubtreeQuery, variables: { rootId: treeParentId } },
        ],
      }).catch((error) => rethrowAsSlugConflict(error, input.slug))

      const row = readCreatedRow(result)
      return {
        documentTreeRowId: row.rowId,
        documentId,
        slug: row.slug ?? input.slug,
      }
    },
    [createDocumentMutation, addTreeNodeMutation],
  )
}

function buildAddTreeNodeVariables(
  input: CreateDocumentInput,
  documentId: string,
  treeParentId: string | null,
) {
  return {
    parentId: treeParentId,
    slug: input.slug,
    orderIndex: generateKeyBetween(null, null),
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
