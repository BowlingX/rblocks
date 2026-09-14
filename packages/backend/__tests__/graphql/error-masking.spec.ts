import { ErrorCode } from '@rblocks/core/errors'
import { beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import {
  createTestUser,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  runGraphQLQuery,
  setup,
} from '../helpers/utils.js'

setup()

const AddTreeNodeMutation = graphql(`
  mutation AddTreeNodeForErrorTest(
    $parentId: UUID
    $slug: String
    $orderIndex: String
    $name: String
  ) {
    addTreeNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pOrderIndex: $orderIndex
        pName: $name
        pNodeType: folder
      }
    ) {
      result {
        rowId
        slug
      }
    }
  }
`)

const AddDocumentMutation = graphql(`
  mutation AddDocumentForErrorTest($slug: String!, $documentId: UUID!) {
    addTreeNode(
      input: { pSlug: $slug, pDocumentId: $documentId, pNodeType: document }
    ) {
      result {
        rowId
      }
    }
  }
`)

const CreateDocumentMutation = graphql(`
  mutation CreateDocumentForErrorTest(
    $rowId: UUID!
    $data: Base64EncodedBinary!
  ) {
    createDocumentWithContent(input: { pRowId: $rowId, pData: $data }) {
      result {
        documentId
      }
    }
  }
`)

const FetchSubtreeQuery = graphql(`
  query FetchSubtreeForErrorTest($rootId: UUID) {
    fetchSubtree(pRootId: $rootId) {
      nodes {
        rowId
      }
    }
  }
`)

interface MaskedGraphQLError {
  message: string
  extensions?: { code?: string }
}

describe('error masking', () => {
  let authHeaders: Headers

  beforeAll(async () => {
    const user = await createTestUser('error-mask-test@example.com')
    const { headers } = await loginTestUser(user.id)
    authHeaders = headers
  })

  test('slug conflict surfaces as SLUG_CONFLICT code with user-facing message', async () => {
    const slug = `mask-conflict-${crypto.randomUUID().slice(0, 6)}`
    const documentId = crypto.randomUUID()
    await runAuthenticatedGraphQLQuery(CreateDocumentMutation, authHeaders, {
      rowId: documentId,
      data: Buffer.from('x').toString('base64'),
    })
    const first = await runAuthenticatedGraphQLQuery(
      AddDocumentMutation,
      authHeaders,
      { slug, documentId },
    )
    expect(first.errors).toBeUndefined()
    expect(first.data?.addTreeNode?.result?.rowId).toBeDefined()

    const secondDocumentId = crypto.randomUUID()
    await runAuthenticatedGraphQLQuery(CreateDocumentMutation, authHeaders, {
      rowId: secondDocumentId,
      data: Buffer.from('x').toString('base64'),
    })
    const second = await runAuthenticatedGraphQLQuery(
      AddDocumentMutation,
      authHeaders,
      { slug, documentId: secondDocumentId },
    )

    expect(second.data?.addTreeNode).toBeNull()
    expect(Array.isArray(second.errors)).toBe(true)
    const error = (second.errors as MaskedGraphQLError[])[0]
    expect(error?.extensions?.code).toBe(ErrorCode.SlugConflict)
    expect(error?.message).toBe(
      "A document with this slug already exists at this level. Folders don't create separate namespaces — only documents do.",
    )
    expect(error?.message).not.toMatch(/An error occurred \(logged with hash/iu)
  })

  test('invalid slug format surfaces as INVALID_SLUG code with user-facing message', async () => {
    const documentId = crypto.randomUUID()
    await runAuthenticatedGraphQLQuery(CreateDocumentMutation, authHeaders, {
      rowId: documentId,
      data: Buffer.from('x').toString('base64'),
    })
    const result = await runAuthenticatedGraphQLQuery(
      AddDocumentMutation,
      authHeaders,
      { slug: 'Bad Slug', documentId },
    )

    expect(result.data?.addTreeNode).toBeNull()
    const error = (result.errors as MaskedGraphQLError[])[0]
    expect(error?.extensions?.code).toBe(ErrorCode.InvalidSlug)
    expect(error?.message).toBe(
      'Slugs may only contain lowercase letters, digits and . _ ~ -, and must start and end with a letter or digit.',
    )
    expect(error?.message).not.toMatch(/An error occurred \(logged with hash/iu)
  })

  test('unknown query errors still fall back to the default hashed mask', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      FetchSubtreeQuery,
      authHeaders,
      { rootId: 'not-a-valid-uuid' },
    )

    expect(Array.isArray(result.errors)).toBe(true)
    const error = (result.errors as MaskedGraphQLError[])[0]
    expect(error?.extensions?.code).not.toBe(ErrorCode.SlugConflict)
  })

  test('folder name conflict (case-insensitive) surfaces FOLDER_NAME_CONFLICT', async () => {
    const baseName = `Mask Folder ${crypto.randomUUID().slice(0, 6)}`
    const first = await runAuthenticatedGraphQLQuery(
      AddTreeNodeMutation,
      authHeaders,
      { name: baseName },
    )
    expect(first.errors).toBeUndefined()

    const second = await runAuthenticatedGraphQLQuery(
      AddTreeNodeMutation,
      authHeaders,
      { name: baseName.toLowerCase() },
    )
    expect(Array.isArray(second.errors)).toBe(true)
    const error = (second.errors as MaskedGraphQLError[])[0]
    expect(error?.extensions?.code).toBe(ErrorCode.FolderNameConflict)
    expect(error?.message).toBe(
      'A folder with this name already exists at this level.',
    )
  })

  test('placing a folder under a document surfaces INVALID_TREE_PARENT', async () => {
    const docDocId = crypto.randomUUID()
    await runAuthenticatedGraphQLQuery(CreateDocumentMutation, authHeaders, {
      rowId: docDocId,
      data: Buffer.from('x').toString('base64'),
    })
    const doc = await runAuthenticatedGraphQLQuery(
      AddDocumentMutation,
      authHeaders,
      {
        slug: `parent-doc-${crypto.randomUUID().slice(0, 6)}`,
        documentId: docDocId,
      },
    )
    const parentDocId = doc.data!.addTreeNode!.result!.rowId

    const result = await runAuthenticatedGraphQLQuery(
      AddTreeNodeMutation,
      authHeaders,
      { parentId: parentDocId, name: 'Forbidden' },
    )
    expect(Array.isArray(result.errors)).toBe(true)
    const error = (result.errors as MaskedGraphQLError[])[0]
    expect(error?.extensions?.code).toBe(ErrorCode.InvalidTreeParent)
    expect(error?.message).toBe(
      'This item can only be placed inside a folder or at the top level.',
    )
  })
})

describe('authorization error mapping', () => {
  test('anonymous read of a protected resource surfaces UNAUTHENTICATED', async () => {
    const result = await runGraphQLQuery({
      query: 'query AnonDocumentTrees { documentTrees { nodes { rowId } } }',
    })

    expect(Array.isArray(result.errors)).toBe(true)
    const error = (result.errors as MaskedGraphQLError[])[0]
    expect(error?.extensions?.code).toBe('UNAUTHENTICATED')
    expect(error?.message).toBe('Authentication required')
    expect(error?.message).not.toMatch(/An error occurred \(logged with hash/iu)
  })

  test('anonymous mutation surfaces UNAUTHENTICATED', async () => {
    const result = await runGraphQLQuery({
      query:
        'mutation AnonAddTreeNode { addTreeNode(input: { pNodeType: folder, pName: "anon-authz" }) { result { rowId } } }',
    })

    expect(Array.isArray(result.errors)).toBe(true)
    const error = (result.errors as MaskedGraphQLError[])[0]
    expect(error?.extensions?.code).toBe('UNAUTHENTICATED')
  })

  test('authenticated user without permission surfaces FORBIDDEN', async () => {
    const user = await createTestUser('forbidden-authz@example.com')
    const { headers } = await loginTestUser(user.id)

    const result = await runGraphQLQuery({
      query:
        'mutation ForbiddenSubmit($id: UUID!) { submitPublish(input: { pPublishId: $id }) { result { rowId } } }',
      variables: { id: crypto.randomUUID() },
      headers,
    })

    expect(Array.isArray(result.errors)).toBe(true)
    const error = (result.errors as MaskedGraphQLError[])[0]
    expect(error?.extensions?.code).toBe('FORBIDDEN')
    expect(error?.message).toBe("You don't have permission to do that.")
    expect(error?.message).not.toMatch(/An error occurred \(logged with hash/iu)
  })
})
