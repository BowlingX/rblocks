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
        isLive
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

const AddAssetFolder = graphql(`
  mutation RestoreSpecAddAssetFolder($name: String!) {
    addAssetNode(input: { pName: $name, pNodeType: folder }) {
      result {
        rowId
      }
    }
  }
`)

const DeleteAssetNode = graphql(`
  mutation RestoreSpecDeleteAssetNode($nodeId: UUID!) {
    deleteAssetNode(input: { pNodeId: $nodeId }) {
      clientMutationId
    }
  }
`)

const AssetTrash = graphql(`
  query RestoreSpecAssetTrash {
    orphanedDocuments(pTrees: [asset]) {
      nodes {
        nodeId
      }
    }
  }
`)

const PurgeDeletedAssetNode = graphql(`
  mutation RestoreSpecPurgeDeletedAssetNode($nodeId: UUID!) {
    purgeDeletedAssetNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

const EmptyAssetTrash = graphql(`
  mutation RestoreSpecEmptyAssetTrash {
    emptyAssetTrash(input: {}) {
      result
    }
  }
`)

const PurgeDeletedTreeNode = graphql(`
  mutation RestoreSpecPurgeDeletedTreeNode($nodeId: UUID!) {
    purgeDeletedTreeNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

const EmptyDocumentTrash = graphql(`
  mutation RestoreSpecEmptyDocumentTrash {
    emptyDocumentTrash(input: {}) {
      result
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
    expect(match?.isLive).toBe(false)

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

  async function trashAssetFolder(name: string) {
    const added = await runAuthenticatedGraphQLQuery(
      AddAssetFolder,
      authHeaders,
      { name },
    )
    expect(added.errors).toBeUndefined()
    const nodeId = added.data?.addAssetNode?.result?.rowId
    assert.ok(nodeId)
    const deleted = await runAuthenticatedGraphQLQuery(
      DeleteAssetNode,
      authHeaders,
      { nodeId },
    )
    expect(deleted.errors).toBeUndefined()
    return nodeId
  }

  async function assetTrash() {
    const res = await runAuthenticatedGraphQLQuery(AssetTrash, authHeaders)
    expect(res.errors).toBeUndefined()
    return res.data?.orphanedDocuments?.nodes.map((node) => node?.nodeId)
  }

  test('purgeDeletedAssetNode removes a trash entry for good', async () => {
    const purgedId = await trashAssetFolder('GQL Purge One')
    const keptId = await trashAssetFolder('GQL Purge Two')
    expect(await assetTrash()).toEqual(
      expect.arrayContaining([purgedId, keptId]),
    )

    const purged = await runAuthenticatedGraphQLQuery(
      PurgeDeletedAssetNode,
      authHeaders,
      { nodeId: purgedId },
    )
    expect(purged.errors).toBeUndefined()
    expect(purged.data?.purgeDeletedAssetNode?.result).toBe(0)

    const trash = await assetTrash()
    expect(trash).toContain(keptId)
    expect(trash).not.toContain(purgedId)
  })

  test('purgeDeletedTreeNode deletes a trashed page for good', async () => {
    const { documentId, nodeId } = await createPage('gql-purge', 'GQL Purge')
    await runAuthenticatedGraphQLQuery(DeleteTreeNode, authHeaders, { nodeId })

    const purged = await runAuthenticatedGraphQLQuery(
      PurgeDeletedTreeNode,
      authHeaders,
      { nodeId },
    )
    expect(purged.errors).toBeUndefined()
    expect(purged.data?.purgeDeletedTreeNode?.result).toBe(1)

    const orphans = await runAuthenticatedGraphQLQuery(
      OrphanedDocuments,
      authHeaders,
    )
    expect(
      orphans.data?.orphanedDocuments?.nodes.map((node) => node?.documentId),
    ).not.toContain(documentId)
  })

  test('purge mutations require authentication', async () => {
    const nodeId = crypto.randomUUID()
    const refused = await Promise.all([
      runAnonymousGraphQLQuery(PurgeDeletedAssetNode, { nodeId }),
      runAnonymousGraphQLQuery(EmptyAssetTrash),
      runAnonymousGraphQLQuery(PurgeDeletedTreeNode, { nodeId }),
      runAnonymousGraphQLQuery(EmptyDocumentTrash),
    ])
    for (const res of refused) expect(res.errors).toBeDefined()
  })

  test('restore mutations require authentication', async () => {
    const res = await runAnonymousGraphQLQuery(RestoreDeletedTreeNode, {
      nodeId: crypto.randomUUID(),
    })
    expect(res.errors).toBeDefined()
  })

  test('anonymous orphanedDocuments is refused', async () => {
    const res = await runAnonymousGraphQLQuery(OrphanedDocuments)
    expect(res.errors).toBeDefined()
  })
})
