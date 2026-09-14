import assert from 'node:assert'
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

const CreateDocument = graphql(`
  mutation RestoreSpecCreateDocument(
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

const AddTreeNode = graphql(`
  mutation RestoreSpecAddTreeNode(
    $slug: String
    $documentId: UUID
    $name: String
  ) {
    addTreeNode(
      input: {
        pSlug: $slug
        pDocumentId: $documentId
        pName: $name
        pNodeType: document
      }
    ) {
      result {
        __typename
        rowId
        slug
        nodeType
        ... on PageNode {
          documentId
        }
      }
    }
  }
`)

const DeleteTreeNode = graphql(`
  mutation RestoreSpecDeleteTreeNode($nodeId: UUID!) {
    deleteTreeNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

const OrphanedDocuments = graphql(`
  query RestoreSpecOrphanedDocuments {
    orphanedDocuments {
      nodes {
        documentId
        nodeId
        lastKnownName
        lastKnownSlugPath
        tree
        nodeType
        wasPublished
        sourceKind
      }
    }
  }
`)

const RestoreDeletedTreeNode = graphql(`
  mutation RestoreSpecRestoreDeletedTreeNode($nodeId: UUID!) {
    restoreDeletedTreeNode(input: { pNodeId: $nodeId }) {
      result {
        __typename
        rowId
        slug
        nodeType
        ... on PageNode {
          documentId
        }
      }
    }
  }
`)

describe('restore GraphQL surface', () => {
  let authHeaders: Headers

  beforeAll(async () => {
    const user = await createTestUser('restore-gql@example.com')
    const { headers } = await loginTestUser(user.id)
    authHeaders = headers
  })

  async function createPage(slug: string, name: string) {
    const documentId = crypto.randomUUID()
    await runAuthenticatedGraphQLQuery(CreateDocument, authHeaders, {
      rowId: documentId,
      data: Buffer.from('x').toString('base64'),
    })
    const res = await runAuthenticatedGraphQLQuery(AddTreeNode, authHeaders, {
      slug,
      documentId,
      name,
    })
    expect(res.errors).toBeUndefined()
    const node = res.data?.addTreeNode?.result
    if (node?.__typename !== 'PageNode') {
      throw new Error(`expected PageNode, got ${String(node?.__typename)}`)
    }
    return { documentId, nodeId: node.rowId }
  }

  test('orphanedDocuments lists a deleted page and restoreDeletedTreeNode brings it back', async () => {
    const { documentId, nodeId } = await createPage(
      'gql-restore',
      'GQL Restore',
    )

    const del = await runAuthenticatedGraphQLQuery(
      DeleteTreeNode,
      authHeaders,
      {
        nodeId,
      },
    )
    expect(del.errors).toBeUndefined()

    const orphans = await runAuthenticatedGraphQLQuery(
      OrphanedDocuments,
      authHeaders,
    )
    expect(orphans.errors).toBeUndefined()
    const match = orphans.data?.orphanedDocuments?.nodes.find(
      (n) => n?.documentId === documentId,
    )
    expect(match).toBeDefined()
    expect(match?.nodeId).toBe(nodeId)
    expect(match?.lastKnownName).toBe('GQL Restore')
    expect(match?.tree).toBe('document')
    expect(match?.nodeType).toBe('document')
    expect(match?.sourceKind).toBe('add')

    const restored = await runAuthenticatedGraphQLQuery(
      RestoreDeletedTreeNode,
      authHeaders,
      { nodeId },
    )
    expect(restored.errors).toBeUndefined()
    const result = restored.data?.restoreDeletedTreeNode?.result
    expect(result?.__typename).toBe('PageNode')
    expect(result?.rowId).toBe(nodeId)
    expect(result?.slug).toBe('gql-restore')
    assert.ok(result?.__typename === 'PageNode')
    expect(result.documentId).toBe(documentId)
  })

  test('restore mutations require authentication', async () => {
    const res = await runAnonymousGraphQLQuery(RestoreDeletedTreeNode, {
      nodeId: crypto.randomUUID(),
    })
    expect(res.errors).toBeDefined()
  })

  test('orphanedDocuments returns nothing without a content session', async () => {
    const res = await runAnonymousGraphQLQuery(OrphanedDocuments)
    expect(res.data?.orphanedDocuments?.nodes.length).toBe(0)
  })
})
