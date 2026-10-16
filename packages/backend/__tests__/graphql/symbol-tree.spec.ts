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

const AddSymbolNodeMutation = graphql(`
  mutation AddSymbolNode(
    $parentId: UUID
    $slug: String!
    $nodeType: SymbolTreeNodeType
    $documentId: UUID
    $orderIndex: String
    $name: String
  ) {
    addSymbolNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pNodeType: $nodeType
        pDocumentId: $documentId
        pOrderIndex: $orderIndex
        pName: $name
      }
    ) {
      result {
        ... on SymbolFolder {
          rowId
          parentId
          slug
          slugPath
          nodeType
          name
        }
        ... on Symbol {
          rowId
          parentId
          slug
          slugPath
          nodeType
          documentId
          name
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

  beforeAll(async () => {
    const user = await createTestUser('symbol-test@example.com')
    const { headers } = await loginTestUser(user.id)
    authHeaders = headers
  })

  async function createSymbolDoc() {
    const docId = crypto.randomUUID()
    await runAuthenticatedGraphQLQuery(
      graphql(`
        mutation CreateSymbolDoc($rowId: UUID!, $data: Base64EncodedBinary!) {
          createDocumentWithContent(input: { pRowId: $rowId, pData: $data }) {
            result {
              documentId
            }
          }
        }
      `),
      authHeaders,
      { rowId: docId, data: btoa('symbol-doc') },
    )
    return docId
  }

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
          documentId: await createSymbolDoc(),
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
        documentId: await createSymbolDoc(),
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
        documentId: await createSymbolDoc(),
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
    test('cannot query symbols', async () => {
      const result = await runAnonymousGraphQLQuery(FetchSymbolSubtreeQuery)
      expect(result.errors).toBeDefined()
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
