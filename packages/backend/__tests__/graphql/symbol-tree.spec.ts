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

const AddSymbolNodeMutation = graphql(`
  mutation AddSymbolNode(
    $parentId: UUID
    $slug: String!
    $nodeType: String
    $documentId: UUID
    $orderIndex: String
    $metadata: JSON
  ) {
    addSymbolNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pNodeType: $nodeType
        pDocumentId: $documentId
        pOrderIndex: $orderIndex
        pMetadata: $metadata
      }
    ) {
      result {
        ... on SymbolFolder {
          rowId
          parentId
          slug
          slugPath
          nodeType
          metadata
        }
        ... on Symbol {
          rowId
          parentId
          slug
          slugPath
          nodeType
          documentId
          metadata
        }
      }
    }
  }
`)

const FetchSymbolSubtreeQuery = graphql(`
  query FetchSymbolSubtree($rootId: UUID) {
    fetchSymbolSubtree(pRootId: $rootId) {
      nodes {
        ... on SymbolFolder {
          rowId
          parentId
          slug
          slugPath
          nodeType
        }
        ... on Symbol {
          rowId
          parentId
          slug
          slugPath
          nodeType
          documentId
        }
      }
    }
  }
`)

const ResolveSymbolPathQuery = graphql(`
  query ResolveSymbolPath($urlPath: String!) {
    resolveSymbolPath(pUrlPath: $urlPath) {
      ... on SymbolFolder {
        rowId
        slug
        nodeType
      }
      ... on Symbol {
        rowId
        slug
        nodeType
        documentId
      }
    }
  }
`)

describe('symbol_tree GraphQL', () => {
  let authHeaders: Headers
  let docId: string

  beforeAll(async () => {
    const user = await createTestUser('symbol-test@example.com')
    const { headers } = await loginTestUser(user.id)
    authHeaders = headers

    const createDoc = await runAuthenticatedGraphQLQuery(
      graphql(`
        mutation CreateSymbolDoc($data: Base64EncodedBinary!) {
          createDocument(input: { document: { data: $data } }) {
            document {
              rowId
            }
          }
        }
      `),
      authHeaders,
      { data: btoa('symbol-doc') },
    )
    docId = (
      createDoc.data as Record<string, unknown> as {
        createDocument: { document: { rowId: string } }
      }
    ).createDocument.document.rowId
  })

  describe('polymorphic types', () => {
    test('creates a folder node', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        AddSymbolNodeMutation,
        authHeaders,
        { slug: 'navigation', nodeType: 'folder' },
      )

      expect(result.errors).toBeUndefined()
      expect(sanitize(result.data?.addSymbolNode?.result)).toMatchSnapshot()
    })

    test('creates a symbol node with document', async () => {
      const folder = await runAuthenticatedGraphQLQuery(
        AddSymbolNodeMutation,
        authHeaders,
        { slug: 'components', nodeType: 'folder' },
      )
      const folderId = (folder.data?.addSymbolNode?.result as { rowId: string })
        ?.rowId

      const result = await runAuthenticatedGraphQLQuery(
        AddSymbolNodeMutation,
        authHeaders,
        {
          parentId: folderId,
          slug: 'header',
          nodeType: 'symbol',
          documentId: docId,
        },
      )

      expect(result.errors).toBeUndefined()
      expect(sanitize(result.data?.addSymbolNode?.result)).toMatchSnapshot()
    })
  })

  describe('fetchSymbolSubtree', () => {
    test('returns polymorphic nodes', async () => {
      const folder = await runAuthenticatedGraphQLQuery(
        AddSymbolNodeMutation,
        authHeaders,
        { slug: 'layout', nodeType: 'folder' },
      )
      const folderId = (folder.data?.addSymbolNode?.result as { rowId: string })
        ?.rowId

      await runAuthenticatedGraphQLQuery(AddSymbolNodeMutation, authHeaders, {
        parentId: folderId,
        slug: 'footer',
        nodeType: 'symbol',
        documentId: docId,
      })

      const result = await runAuthenticatedGraphQLQuery(
        FetchSymbolSubtreeQuery,
        authHeaders,
        { rootId: folderId },
      )

      expect(result.errors).toBeUndefined()
      const nodes = result.data?.fetchSymbolSubtree?.nodes
      expect(nodes).toHaveLength(2)
      expect(sanitize(nodes)).toMatchSnapshot()
    })
  })

  describe('resolveSymbolPath', () => {
    test('resolves path to symbol', async () => {
      const folder = await runAuthenticatedGraphQLQuery(
        AddSymbolNodeMutation,
        authHeaders,
        { slug: 'shared', nodeType: 'folder' },
      )
      const folderId = (folder.data?.addSymbolNode?.result as { rowId: string })
        ?.rowId

      await runAuthenticatedGraphQLQuery(AddSymbolNodeMutation, authHeaders, {
        parentId: folderId,
        slug: 'cta-banner',
        nodeType: 'symbol',
        documentId: docId,
      })

      const result = await runAuthenticatedGraphQLQuery(
        ResolveSymbolPathQuery,
        authHeaders,
        { urlPath: 'shared/cta-banner' },
      )

      expect(result.errors).toBeUndefined()
      expect(sanitize(result.data?.resolveSymbolPath)).toMatchSnapshot()
    })
  })

  describe('anonymous access', () => {
    test('can query symbols', async () => {
      const result = await runAnonymousGraphQLQuery(FetchSymbolSubtreeQuery)
      expect(result.errors).toBeUndefined()
    })

    test('cannot create symbols', async () => {
      const result = await runAnonymousGraphQLQuery(AddSymbolNodeMutation, {
        slug: 'hacked',
        nodeType: 'folder',
      })
      expect(result.errors).toBeDefined()
    })
  })
})
