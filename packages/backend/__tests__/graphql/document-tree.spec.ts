import { beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import { sanitize } from '../helpers/sanitize.js'
import {
  createTestUser,
  loginTestUser,
  runAnonymousGraphQLQuery,
  runAuthenticatedGraphQLQuery,
  setup,
} from '../helpers/utils.js'

setup()

function asPageNode<T extends { __typename?: string }>(
  node: T | null | undefined,
): Extract<T, { __typename?: 'PageNode' }> {
  if (node?.__typename !== 'PageNode') {
    throw new Error(`expected PageNode, got ${String(node?.__typename)}`)
  }
  return node as Extract<T, { __typename?: 'PageNode' }>
}

const AddTreeNodeMutation = graphql(`
  mutation AddTreeNode(
    $parentId: UUID
    $slug: String
    $documentId: UUID
    $orderIndex: String
    $name: String
    $type: String
    $nodeType: DocumentTreeNodeType
  ) {
    addTreeNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pDocumentId: $documentId
        pOrderIndex: $orderIndex
        pName: $name
        pType: $type
        pNodeType: $nodeType
      }
    ) {
      result {
        __typename
        rowId
        parentId
        slug
        path
        orderIndex
        name
        nodeType
        ... on PageNode {
          slugPath
          documentId
          type
        }
      }
    }
  }
`)

const CreateDocumentMutation = graphql(`
  mutation CreateDocument($rowId: UUID!, $data: Base64EncodedBinary!) {
    createDocumentWithContent(input: { pRowId: $rowId, pData: $data }) {
      result {
        documentId
      }
    }
  }
`)

async function addDocumentNode(
  authHeaders: Headers,
  vars: {
    parentId?: string
    slug: string
    orderIndex?: string
    name?: string
    type?: string
  },
) {
  const documentId = crypto.randomUUID()
  const data = Buffer.from('test').toString('base64')
  await runAuthenticatedGraphQLQuery(CreateDocumentMutation, authHeaders, {
    rowId: documentId,
    data,
  })
  return runAuthenticatedGraphQLQuery(AddTreeNodeMutation, authHeaders, {
    ...vars,
    documentId,
    nodeType: 'document',
  })
}

const MoveTreeNodeMutation = graphql(`
  mutation MoveTreeNode(
    $nodeId: UUID!
    $newParentId: UUID
    $newOrderIndex: String
  ) {
    moveTreeNode(
      input: {
        pNodeId: $nodeId
        pNewParentId: $newParentId
        pNewOrderIndex: $newOrderIndex
      }
    ) {
      result {
        rowId
        parentId
        slug
        path
        nodeType
        ... on PageNode {
          slugPath
        }
      }
    }
  }
`)

const FetchSubtreeQuery = graphql(`
  query FetchSubtree($rootId: UUID) {
    fetchSubtree(pRootId: $rootId) {
      nodes {
        rowId
        parentId
        slug
        orderIndex
        name
        nodeType
        ... on PageNode {
          slugPath
          documentId
          type
        }
      }
    }
  }
`)

const ResolveTreePathQuery = graphql(`
  query ResolveTreePath($urlPath: String!) {
    resolveTreePath(pUrlPath: $urlPath) {
      rowId
      slug
      name
      nodeType
      ... on PageNode {
        slugPath
        documentId
        type
      }
    }
  }
`)

const RenameTreeNodeMutation = graphql(`
  mutation RenameTreeNode($rowId: UUID!, $name: String!) {
    renameTreeNodeName(input: { pNodeId: $rowId, pNewName: $name }) {
      result {
        __typename
        rowId
        name
        nodeType
        ... on PageNode {
          type
        }
      }
    }
  }
`)

describe('document_tree GraphQL', () => {
  let authHeaders: Headers

  beforeAll(async () => {
    const user = await createTestUser('tree-test@example.com')
    const { headers } = await loginTestUser(user.id)
    authHeaders = headers
  })

  describe('addTreeNode', () => {
    test('creates a root document node', async () => {
      const result = await addDocumentNode(authHeaders, { slug: 'products' })
      expect(result.errors).toBeUndefined()
      expect(sanitize(result.data?.addTreeNode?.result)).toMatchSnapshot()
    })

    test('creates a child node', async () => {
      const parent = await addDocumentNode(authHeaders, { slug: 'shop' })
      const parentId = parent.data?.addTreeNode?.result?.rowId

      const result = await addDocumentNode(authHeaders, {
        parentId,
        slug: 'widgets',
      })

      expect(result.errors).toBeUndefined()
      const node = result.data?.addTreeNode?.result
      expect(node?.nodeType).toBe('document')
      expect(asPageNode(node).slugPath).toBe('shop/widgets')
      expect(node?.parentId).toBe(parentId)
    })

    test('creates a folder', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        AddTreeNodeMutation,
        authHeaders,
        { name: 'Archive', nodeType: 'folder' },
      )

      expect(result.errors).toBeUndefined()
      const node = result.data?.addTreeNode?.result
      expect(node?.nodeType).toBe('folder')
      expect(node?.__typename).toBe('DocumentFolder')
    })

    test('document under folder has folder-free slugPath', async () => {
      const folder = await runAuthenticatedGraphQLQuery(
        AddTreeNodeMutation,
        authHeaders,
        { name: 'Internal', nodeType: 'folder' },
      )
      const folderId = folder.data?.addTreeNode?.result?.rowId

      const doc = await addDocumentNode(authHeaders, {
        parentId: folderId,
        slug: 'about',
      })

      const node = doc.data?.addTreeNode?.result
      expect(node?.__typename).toBe('PageNode')
      expect(asPageNode(node).slugPath).toBe('about')
    })
  })

  describe('moveTreeNode', () => {
    test('moves node and updates slugPath', async () => {
      const a = await addDocumentNode(authHeaders, { slug: 'section-a' })
      const b = await addDocumentNode(authHeaders, { slug: 'section-b' })
      const child = await addDocumentNode(authHeaders, {
        parentId: a.data?.addTreeNode?.result?.rowId,
        slug: 'item',
      })

      const result = await runAuthenticatedGraphQLQuery(
        MoveTreeNodeMutation,
        authHeaders,
        {
          nodeId: child.data!.addTreeNode!.result!.rowId,
          newParentId: b.data?.addTreeNode?.result?.rowId,
        },
      )

      expect(result.errors).toBeUndefined()
      expect(sanitize(result.data?.moveTreeNode?.result)).toMatchSnapshot()
    })
  })

  describe('fetchSubtree', () => {
    test('returns tree structure with mixed folders and documents', async () => {
      const root = await runAuthenticatedGraphQLQuery(
        AddTreeNodeMutation,
        authHeaders,
        { name: 'Docs', orderIndex: 'a', nodeType: 'folder' },
      )
      const rootId = root.data?.addTreeNode?.result?.rowId
      await addDocumentNode(authHeaders, {
        parentId: rootId,
        slug: 'getting-started',
        orderIndex: 'a',
      })
      await addDocumentNode(authHeaders, {
        parentId: rootId,
        slug: 'api-reference',
        orderIndex: 'b',
      })

      const result = await runAuthenticatedGraphQLQuery(
        FetchSubtreeQuery,
        authHeaders,
        { rootId },
      )

      expect(result.errors).toBeUndefined()
      expect(sanitize(result.data?.fetchSubtree?.nodes)).toMatchSnapshot()
    })
  })

  describe('resolveTreePath', () => {
    test('resolves URL path to node', async () => {
      const parent = await addDocumentNode(authHeaders, { slug: 'blog' })
      await addDocumentNode(authHeaders, {
        parentId: parent.data?.addTreeNode?.result?.rowId,
        slug: 'first-post',
      })

      const result = await runAuthenticatedGraphQLQuery(
        ResolveTreePathQuery,
        authHeaders,
        { urlPath: 'blog/first-post' },
      )

      expect(result.errors).toBeUndefined()
      expect(sanitize(result.data?.resolveTreePath)).toMatchSnapshot()
    })

    test('resolves document inside a folder using the bare slug', async () => {
      const folder = await runAuthenticatedGraphQLQuery(
        AddTreeNodeMutation,
        authHeaders,
        { name: 'Team', nodeType: 'folder' },
      )
      await addDocumentNode(authHeaders, {
        parentId: folder.data?.addTreeNode?.result?.rowId,
        slug: 'careers',
      })

      const result = await runAuthenticatedGraphQLQuery(
        ResolveTreePathQuery,
        authHeaders,
        { urlPath: 'careers' },
      )

      expect(result.errors).toBeUndefined()
      const node = result.data?.resolveTreePath
      expect(node?.slug).toBe('careers')
      expect(node?.nodeType).toBe('document')
    })
  })

  describe('rename', () => {
    test('renames a node display name without touching the slug', async () => {
      const added = await addDocumentNode(authHeaders, {
        slug: 'pricing',
        name: 'Pricing',
        type: 'page',
      })
      const rowId = added.data?.addTreeNode?.result?.rowId
      expect(rowId).toBeDefined()

      const renamed = await runAuthenticatedGraphQLQuery(
        RenameTreeNodeMutation,
        authHeaders,
        { rowId: rowId!, name: 'Pricing & Plans' },
      )
      expect(renamed.errors).toBeUndefined()
      expect(renamed.data?.renameTreeNodeName?.result?.name).toBe(
        'Pricing & Plans',
      )
      const result = renamed.data?.renameTreeNodeName?.result
      expect(asPageNode(result).type).toBe('page')
    })

    test('renames a folder', async () => {
      const folder = await runAuthenticatedGraphQLQuery(
        AddTreeNodeMutation,
        authHeaders,
        { name: 'Old Renamed Folder', nodeType: 'folder' },
      )
      const rowId = folder.data?.addTreeNode?.result?.rowId

      const renamed = await runAuthenticatedGraphQLQuery(
        RenameTreeNodeMutation,
        authHeaders,
        { rowId: rowId!, name: 'New Renamed Folder' },
      )

      expect(renamed.errors).toBeUndefined()
      expect(renamed.data?.renameTreeNodeName?.result?.name).toBe(
        'New Renamed Folder',
      )
      expect(renamed.data?.renameTreeNodeName?.result?.nodeType).toBe('folder')
    })

    test('anonymous cannot rename', async () => {
      const added = await addDocumentNode(authHeaders, {
        slug: 'locked',
        name: 'Locked',
      })
      const rowId = added.data?.addTreeNode?.result?.rowId

      const result = await runAnonymousGraphQLQuery(RenameTreeNodeMutation, {
        rowId: rowId!,
        name: 'Hacked',
      })
      expect(result.errors).toBeDefined()
    })

    test('anonymous createDocument hits permission denied for table document', async () => {
      const result = await runAnonymousGraphQLQuery(CreateDocumentMutation, {
        rowId: crypto.randomUUID(),
        data: Buffer.from('x').toString('base64'),
      })
      expect(result.errors).toBeDefined()
    })
  })

  describe('anonymous access', () => {
    test('cannot query tree', async () => {
      const result = await runAnonymousGraphQLQuery(FetchSubtreeQuery)
      expect(result.errors).toBeDefined()
    })

    test('cannot mutate tree', async () => {
      const result = await runAnonymousGraphQLQuery(AddTreeNodeMutation, {
        name: 'Hacked',
        nodeType: 'folder',
      })
      expect(result.errors).toBeDefined()
    })
  })
})
