import { createPageDocument, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'
import { defineComponent, field } from '@rblocks/core/schema'
import { runOnce } from 'graphile-worker'
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import * as Y from 'yjs'

import { graphql } from '#gql/gql.js'
import { publishDocument } from '#worker/tasks/publish-document.js'

import {
  createTestUser,
  loginTestUser,
  runAnonymousGraphQLQuery,
  runAuthenticatedGraphQLQuery,
  sanitize,
  setUserRole,
  setup,
} from '../helpers/utils.js'

setup()

const buttonSchema = defineComponent({
  type: 'Button',
  props: field.object({
    label: field.string(),
    href: field.string().optional(),
  }),
})

const bannerSchema = defineComponent({
  type: 'Banner',
  props: field.object({
    text: field.richtext({ singleBlock: { tag: 'paragraph' } }),
  }),
})

const sectionSchema = defineComponent({
  type: 'Section',
  props: field.object({
    title: field.string(),
  }),
  slots: { content: { label: 'Content' } },
})

const testRegistry = {
  Button: buttonSchema,
  Banner: bannerSchema,
  Section: sectionSchema,
}

type TestDoc = ReturnType<typeof createPageDocument<typeof testRegistry>>

function addSymbolRefNode(ydoc: Y.Doc, parentId: string, symbolDocId: string) {
  const structure = ydoc.getMap<Y.Map<string>>('structure')
  const values = ydoc.getMap<Y.Map<unknown>>('values')

  const nodeId = `node-${randomUUID()}`
  const nodeStructure = new Y.Map<string>()
  nodeStructure.set('parentKey', parentId)
  nodeStructure.set('orderIndex', `z${randomUUID()}`)
  structure.set(nodeId, nodeStructure)

  const nodeMap = new Y.Map<unknown>()
  nodeMap.set('type', NODE_TYPE_SYMBOL_REF)
  nodeMap.set('symbolId', symbolDocId)
  nodeMap.set('props', new Y.Map())
  nodeMap.set('meta', new Y.Map<string>())
  values.set(nodeId, nodeMap)
}

async function createDocumentRecord(
  headers: Headers,
  binary: Uint8Array,
  rowId?: string,
) {
  const result = await runAuthenticatedGraphQLQuery(
    graphql(`
      mutation SymResCreateDoc($data: Base64EncodedBinary!, $rowId: UUID) {
        createDocument(input: { document: { data: $data, rowId: $rowId } }) {
          document {
            rowId
          }
        }
      }
    `),
    headers,
    { data: Buffer.from(binary).toString('base64'), rowId },
  )
  return (
    result.data as {
      createDocument: { document: { rowId: string } }
    }
  ).createDocument.document.rowId
}

async function publishAndProcess(headers: Headers, documentId: string) {
  await runAuthenticatedGraphQLQuery(
    graphql(`
      mutation SymResPublish($documentId: UUID!) {
        publishDocument(input: { pDocumentId: $documentId }) {
          result {
            status
          }
        }
      }
    `),
    headers,
    { documentId },
  )
  const pool = getDbPool()
  await runOnce({
    pgPool: pool,
    taskList: { publishDocument },
    noHandleSignals: true,
  })
}

const ResolvePublishedPageQuery = graphql(`
  query SymResPublishedPage($slugPath: String!) {
    resolvePublishedPage(slugPath: $slugPath) {
      rowId
      slug
      resolvedDocument
    }
  }
`)

const ResolvePublishedSymbolQuery = graphql(`
  query SymResPublishedSymbol($slugPath: String!) {
    resolvePublishedSymbol(slugPath: $slugPath) {
      ... on Symbol {
        rowId
        slug
        resolvedDocument
      }
    }
  }
`)

const ResolveSymbolQuery = graphql(`
  query SymResSymbol($slugPath: String!) {
    resolveSymbol(slugPath: $slugPath) {
      ... on Symbol {
        rowId
        slug
        resolvedDocument
      }
    }
  }
`)

describe('resolve symbols e2e', () => {
  let publisherHeaders: Headers
  const cleanupIds: { table: string; id: string }[] = []

  beforeAll(async () => {
    const publisher = await createTestUser(
      'sym-resolve@test.com',
      'password',
      'Publisher',
    )
    await setUserRole(publisher.id, 'publisher')
    const pLogin = await loginTestUser(publisher.id)
    publisherHeaders = pLogin.headers
  })

  afterAll(async () => {
    const pool = getDbPool()
    for (const { table, id } of cleanupIds.reverse()) {
      await pool.query(`delete from app_public.${table} where id = $1`, [id])
    }
  })

  function trackCleanup(table: string, id: string) {
    cleanupIds.push({ table, id })
  }

  async function addPageNode(slug: string, documentId: string) {
    const result = await runAuthenticatedGraphQLQuery(
      graphql(`
        mutation SymResAddPage($slug: String!, $documentId: UUID) {
          addTreeNode(input: { pSlug: $slug, pDocumentId: $documentId }) {
            result {
              rowId
            }
          }
        }
      `),
      publisherHeaders,
      { slug, documentId },
    )
    return (
      result.data as {
        addTreeNode: { result: { rowId: string } }
      }
    ).addTreeNode.result.rowId
  }

  async function addSymbolNode(
    slug: string,
    documentId: string,
    parentId?: string,
  ) {
    const result = await runAuthenticatedGraphQLQuery(
      graphql(`
        mutation SymResAddSymbol(
          $parentId: UUID
          $slug: String!
          $documentId: UUID
        ) {
          addSymbolNode(
            input: {
              pParentId: $parentId
              pSlug: $slug
              pNodeType: "symbol"
              pDocumentId: $documentId
            }
          ) {
            result {
              ... on Symbol {
                rowId
                slugPath
              }
            }
          }
        }
      `),
      publisherHeaders,
      { parentId, slug, documentId },
    )
    return result.data?.addSymbolNode?.result as {
      rowId: string
      slugPath: string
    }
  }

  async function addSymbolFolder(slug: string) {
    const result = await runAuthenticatedGraphQLQuery(
      graphql(`
        mutation SymResAddFolder($slug: String!) {
          addSymbolNode(input: { pSlug: $slug, pNodeType: "folder" }) {
            result {
              ... on SymbolFolder {
                rowId
              }
            }
          }
        }
      `),
      publisherHeaders,
      { slug },
    )
    return (result.data?.addSymbolNode?.result as undefined | { rowId: string })
      ?.rowId
  }

  async function createAndPublishSymbol(
    slug: string,
    buildFn: (doc: TestDoc) => void,
    parentId?: string,
  ) {
    const ydoc = new Y.Doc()
    const doc = createPageDocument({ ydoc, registry: testRegistry })
    buildFn(doc)
    const binary = Y.encodeStateAsUpdate(ydoc)

    const docId = await createDocumentRecord(publisherHeaders, binary)
    trackCleanup('document', docId)
    await publishAndProcess(publisherHeaders, docId)

    const { rowId } = await addSymbolNode(slug, docId, parentId)
    trackCleanup('symbol_tree', rowId)

    return docId
  }

  describe('page with symbol ref', () => {
    beforeAll(async () => {
      const symbolDocId = await createAndPublishSymbol('resolve-cta', (doc) => {
        doc.addNode('root', 'Button', {
          label: 'Get Started',
          href: '/signup',
        })
      })

      const ydoc = new Y.Doc()
      const doc = createPageDocument({ ydoc, registry: testRegistry })
      doc.addNode('root', 'Banner', {
        text: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Page header' }],
            },
          ],
        },
      })
      addSymbolRefNode(ydoc, 'root', symbolDocId)

      const pageDocId = await createDocumentRecord(
        publisherHeaders,
        Y.encodeStateAsUpdate(ydoc),
      )
      trackCleanup('document', pageDocId)
      await publishAndProcess(publisherHeaders, pageDocId)

      const pageNodeId = await addPageNode('sym-ref-page', pageDocId)
      trackCleanup('document_tree', pageNodeId)
    })

    test('resolvePublishedPage inlines symbol content', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        ResolvePublishedPageQuery,
        publisherHeaders,
        { slugPath: 'sym-ref-page' },
      )

      expect(result.errors).toBeUndefined()
      expect(
        sanitize(result.data?.resolvePublishedPage?.resolvedDocument),
      ).toMatchSnapshot()
    })

    test('symbol ref children contain inlined content', async () => {
      const result = await runAnonymousGraphQLQuery(ResolvePublishedPageQuery, {
        slugPath: 'sym-ref-page',
      })

      expect(result.errors).toBeUndefined()
      const doc = result.data?.resolvePublishedPage?.resolvedDocument as {
        root: Array<{ type: string; children?: Array<{ type: string }> }>
      }
      expect(doc.root).toHaveLength(2)
      expect(doc.root[0]!.type).toBe('Banner')
      expect(doc.root[1]!.type).toBe('$symbol-ref')
      expect(doc.root[1]!.children).toHaveLength(1)
      expect(doc.root[1]!.children![0]!.type).toBe('Button')
    })
  })

  describe('resolvePublishedSymbol', () => {
    beforeAll(async () => {
      const folderId = await addSymbolFolder('resolve-nav')
      if (folderId) {
        trackCleanup('symbol_tree', folderId)
      }

      await createAndPublishSymbol(
        'main-links',
        (doc) => {
          doc.addNode('root', 'Button', { label: 'Home', href: '/' })
          doc.addNode('root', 'Button', { label: 'About', href: '/about' })
        },
        folderId,
      )
    })

    test('returns resolved content by path', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        ResolvePublishedSymbolQuery,
        publisherHeaders,
        { slugPath: 'resolve-nav/main-links' },
      )

      expect(result.errors).toBeUndefined()
      const sym = result.data?.resolvePublishedSymbol as {
        slug: string
        resolvedDocument: unknown
      }
      expect(sym?.slug).toBe('main-links')
      expect(sanitize(sym?.resolvedDocument)).toMatchSnapshot()
    })

    test('works for anonymous users', async () => {
      const result = await runAnonymousGraphQLQuery(
        ResolvePublishedSymbolQuery,
        { slugPath: 'resolve-nav/main-links' },
      )

      expect(result.errors).toBeUndefined()
      const sym = result.data?.resolvePublishedSymbol as {
        resolvedDocument: unknown
      }
      expect(sym?.resolvedDocument).toBeDefined()
    })

    test('resolveSymbol returns content for authenticated users', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        ResolveSymbolQuery,
        publisherHeaders,
        { slugPath: 'resolve-nav/main-links' },
      )

      expect(result.errors).toBeUndefined()
      const sym = result.data?.resolveSymbol as {
        slug: string
        resolvedDocument: unknown
      }
      expect(sym?.slug).toBe('main-links')
      expect(sym?.resolvedDocument).toBeDefined()
    })
  })

  describe('recursive symbols', () => {
    beforeAll(async () => {
      const innerDocId = await createAndPublishSymbol(
        'resolve-inner',
        (doc) => {
          doc.addNode('root', 'Button', {
            label: 'Inner CTA',
            href: '/inner',
          })
        },
      )

      const outerYdoc = new Y.Doc()
      const outerDoc = createPageDocument({
        ydoc: outerYdoc,
        registry: testRegistry,
      })
      const sectionId = outerDoc.addNode('root', 'Section', {
        title: 'Outer Section',
      })
      outerDoc.addNode(`${sectionId}:content`, 'Button', {
        label: 'Outer Button',
      })
      addSymbolRefNode(outerYdoc, `${sectionId}:content`, innerDocId)

      const outerDocId = await createDocumentRecord(
        publisherHeaders,
        Y.encodeStateAsUpdate(outerYdoc),
      )
      trackCleanup('document', outerDocId)
      await publishAndProcess(publisherHeaders, outerDocId)

      const { rowId: outerNodeId } = await addSymbolNode(
        'resolve-outer',
        outerDocId,
      )
      trackCleanup('symbol_tree', outerNodeId)

      const pageYdoc = new Y.Doc()
      const pageDoc = createPageDocument({
        ydoc: pageYdoc,
        registry: testRegistry,
      })
      pageDoc.addNode('root', 'Banner', {
        text: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Top of page' }],
            },
          ],
        },
      })
      addSymbolRefNode(pageYdoc, 'root', outerDocId)

      const pageDocId = await createDocumentRecord(
        publisherHeaders,
        Y.encodeStateAsUpdate(pageYdoc),
      )
      trackCleanup('document', pageDocId)
      await publishAndProcess(publisherHeaders, pageDocId)

      const pageNodeId = await addPageNode('recursive-sym-page', pageDocId)
      trackCleanup('document_tree', pageNodeId)
    })

    test('resolvePublishedPage inlines nested symbols recursively', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        ResolvePublishedPageQuery,
        publisherHeaders,
        { slugPath: 'recursive-sym-page' },
      )

      expect(result.errors).toBeUndefined()
      expect(
        sanitize(result.data?.resolvePublishedPage?.resolvedDocument),
      ).toMatchSnapshot()
    })
  })

  describe('symbol containing nested symbol ref', () => {
    beforeAll(async () => {
      const innerDocId = await createAndPublishSymbol(
        'sym-nested-inner',
        (doc) => {
          doc.addNode('root', 'Button', {
            label: 'Deeply Nested',
            href: '/deep',
          })
        },
      )

      const outerYdoc = new Y.Doc()
      const outerDoc = createPageDocument({
        ydoc: outerYdoc,
        registry: testRegistry,
      })
      outerDoc.addNode('root', 'Banner', {
        text: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Outer symbol banner' }],
            },
          ],
        },
      })
      addSymbolRefNode(outerYdoc, 'root', innerDocId)

      const outerDocId = await createDocumentRecord(
        publisherHeaders,
        Y.encodeStateAsUpdate(outerYdoc),
      )
      trackCleanup('document', outerDocId)
      await publishAndProcess(publisherHeaders, outerDocId)

      const { rowId: outerNodeId } = await addSymbolNode(
        'sym-nested-outer',
        outerDocId,
      )
      trackCleanup('symbol_tree', outerNodeId)
    })

    test('resolvePublishedSymbol inlines nested refs', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        ResolvePublishedSymbolQuery,
        publisherHeaders,
        { slugPath: 'sym-nested-outer' },
      )

      expect(result.errors).toBeUndefined()
      expect(
        sanitize(
          (result.data?.resolvePublishedSymbol as { resolvedDocument: unknown })
            ?.resolvedDocument,
        ),
      ).toMatchSnapshot()
    })
  })
})
