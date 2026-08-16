import type { GraphQLFormattedError } from 'graphql'

import { beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import {
  createTestUser,
  loginTestUser,
  runAnonymousGraphQLQuery,
  runAuthenticatedGraphQLQuery,
  setup,
} from '../helpers/utils.js'

setup()

const CreateDocumentMutation = graphql(`
  mutation LinkTargetCreateDocument(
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

const AddTreeNodeMutation = graphql(`
  mutation LinkTargetAddTreeNode(
    $slug: String
    $documentId: UUID
    $name: String
    $nodeType: DocumentTreeNodeType
  ) {
    addTreeNode(
      input: {
        pSlug: $slug
        pDocumentId: $documentId
        pName: $name
        pNodeType: $nodeType
      }
    ) {
      result {
        __typename
        rowId
        ... on PageNode {
          slugPath
          documentId
        }
      }
    }
  }
`)

const LinkTargetsQuery = graphql(`
  query LinkTargets($ids: [UUID]!) {
    documentLinkTargets(pIds: $ids, first: 100) {
      nodes {
        rowId
        ... on PageNode {
          documentId
          slugPath
        }
      }
    }
  }
`)

let authHeaders: Headers
let page: { rowId: string; documentId: string; slugPath: string }
let folderRowId: string

beforeAll(async () => {
  const user = await createTestUser('link-targets@example.com')
  const { headers } = await loginTestUser(user.id)
  authHeaders = headers

  const documentId = crypto.randomUUID()
  await runAuthenticatedGraphQLQuery(CreateDocumentMutation, authHeaders, {
    rowId: documentId,
    data: Buffer.from('test').toString('base64'),
  })
  const added = await runAuthenticatedGraphQLQuery(
    AddTreeNodeMutation,
    authHeaders,
    {
      slug: 'link-target-page',
      documentId,
      name: 'Link target page',
      nodeType: 'document',
    },
  )
  const node = added.data?.addTreeNode?.result
  if (node?.__typename !== 'PageNode') throw new Error('page node missing')
  page = {
    rowId: node.rowId as string,
    documentId: node.documentId as string,
    slugPath: node.slugPath as string,
  }

  const folder = await runAuthenticatedGraphQLQuery(
    AddTreeNodeMutation,
    authHeaders,
    { slug: null, name: 'A folder', nodeType: 'folder' },
  )
  folderRowId = folder.data?.addTreeNode?.result?.rowId as string
})

describe('documentTreesByRowIds', () => {
  test('resolves many rows in one request', async () => {
    const { data } = await runAuthenticatedGraphQLQuery(
      LinkTargetsQuery,
      authHeaders,
      { ids: [page.rowId, crypto.randomUUID()] },
    )

    expect(data?.documentLinkTargets?.nodes).toEqual([
      {
        rowId: page.rowId,
        documentId: page.documentId,
        slugPath: page.slugPath,
      },
    ])
  })

  test('skips folders, which no link can point at', async () => {
    const { data } = await runAuthenticatedGraphQLQuery(
      LinkTargetsQuery,
      authHeaders,
      { ids: [folderRowId] },
    )

    expect(data?.documentLinkTargets?.nodes).toEqual([])
  })

  test('refuses more ids than one round trip allows', async () => {
    const ids = Array.from({ length: 101 }, () => crypto.randomUUID())
    const { errors } = await runAuthenticatedGraphQLQuery(
      LinkTargetsQuery,
      authHeaders,
      { ids },
    )

    const [error] = (errors ?? []) as GraphQLFormattedError[]
    expect(error?.message).toContain('smaller batches')
  })

  test('tells an anonymous caller nothing', async () => {
    // `document_tree_select` is the only gate; the batch field adds no bypass.
    const { data } = await runAnonymousGraphQLQuery(LinkTargetsQuery, {
      ids: [page.rowId],
    })

    expect(data?.documentLinkTargets?.nodes ?? []).toEqual([])
  })
})
