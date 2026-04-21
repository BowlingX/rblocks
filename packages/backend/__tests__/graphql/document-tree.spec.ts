import { beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import {
  createTestUser,
  loginTestUser,
  runAnonymousGraphQLQuery,
  runAuthenticatedGraphQLQuery,
  sanitize,
  setup,
} from '../helpers/utils.js'

setup()

const AddTreeNodeMutation = graphql(`
  mutation AddTreeNode(
    $parentId: UUID
    $slug: String!
    $documentId: UUID
    $orderIndex: String
    $metadata: JSON
  ) {
    addTreeNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pDocumentId: $documentId
        pOrderIndex: $orderIndex
        pMetadata: $metadata
      }
    ) {
      result {
        rowId
        parentId
        slug
        slugPath
        path
        orderIndex
        metadata
        documentId
      }
    }
  }
`)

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
        slugPath
        path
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
        slugPath
        orderIndex
        metadata
        documentId
      }
    }
  }
`)

const ResolveTreePathQuery = graphql(`
  query ResolveTreePath($urlPath: String!) {
    resolveTreePath(pUrlPath: $urlPath) {
      rowId
      slug
      slugPath
      documentId
      metadata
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
    test('creates a root node', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        AddTreeNodeMutation,
        authHeaders,
        { slug: 'products' },
      )

      expect(result.errors).toBeUndefined()
      expect(sanitize(result.data?.addTreeNode?.result)).toMatchSnapshot()
    })

    test('creates a child node', async () => {
      const parent = await runAuthenticatedGraphQLQuery(
        AddTreeNodeMutation,
        authHeaders,
        { slug: 'shop' },
      )
      const parentId = parent.data?.addTreeNode?.result?.rowId

      const result = await runAuthenticatedGraphQLQuery(
        AddTreeNodeMutation,
        authHeaders,
        { parentId, slug: 'widgets' },
      )

      expect(result.errors).toBeUndefined()
      const node = result.data?.addTreeNode?.result
      expect(node?.slugPath).toBe('shop.widgets')
      expect(node?.parentId).toBe(parentId)
    })
  })

  describe('moveTreeNode', () => {
    test('moves node and updates slugPath', async () => {
      const a = await runAuthenticatedGraphQLQuery(
        AddTreeNodeMutation,
        authHeaders,
        { slug: 'section-a' },
      )
      const b = await runAuthenticatedGraphQLQuery(
        AddTreeNodeMutation,
        authHeaders,
        { slug: 'section-b' },
      )
      const child = await runAuthenticatedGraphQLQuery(
        AddTreeNodeMutation,
        authHeaders,
        { parentId: a.data?.addTreeNode?.result?.rowId, slug: 'item' },
      )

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
    test('returns tree structure', async () => {
      const root = await runAuthenticatedGraphQLQuery(
        AddTreeNodeMutation,
        authHeaders,
        { slug: 'docs', orderIndex: 'a' },
      )
      const rootId = root.data?.addTreeNode?.result?.rowId
      await runAuthenticatedGraphQLQuery(AddTreeNodeMutation, authHeaders, {
        parentId: rootId,
        slug: 'getting-started',
        orderIndex: 'a',
      })
      await runAuthenticatedGraphQLQuery(AddTreeNodeMutation, authHeaders, {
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
      const parent = await runAuthenticatedGraphQLQuery(
        AddTreeNodeMutation,
        authHeaders,
        { slug: 'blog' },
      )
      await runAuthenticatedGraphQLQuery(AddTreeNodeMutation, authHeaders, {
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
  })

  describe('anonymous access', () => {
    test('can query tree', async () => {
      const result = await runAnonymousGraphQLQuery(FetchSubtreeQuery)
      expect(result.errors).toBeUndefined()
      expect(result.data?.fetchSubtree?.nodes).toBeDefined()
    })

    test('cannot mutate tree', async () => {
      const result = await runAnonymousGraphQLQuery(AddTreeNodeMutation, {
        slug: 'hacked',
      })
      expect(result.errors).toBeDefined()
    })
  })
})
