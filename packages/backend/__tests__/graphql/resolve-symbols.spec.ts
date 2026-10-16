import type { PgClient } from 'postgraphile/@dataplan/pg'

import { createPageDocument, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'
import { defineComponent, field } from '@rblocks/core/schema'
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import * as Y from 'yjs'

import { graphql } from '#gql/gql.js'
import { contentHash } from '#lib/content-hash.js'
import { serializeFromBinary } from '#lib/serialize.js'
import { resolveDocumentJson } from '#pg/plugins/resolve-document/sql.js'

import { withUser } from '../helpers/pg-session.js'
import { baselineVariantId } from '../helpers/publish.js'
import { sanitize } from '../helpers/sanitize.js'
import {
  createTestUser,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  serviceBearerHeaders,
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
  const documentId = rowId ?? crypto.randomUUID()
  await runAuthenticatedGraphQLQuery(
    graphql(`
      mutation SymResCreateDoc($rowId: UUID!, $data: Base64EncodedBinary!) {
        createDocumentWithContent(input: { pRowId: $rowId, pData: $data }) {
          result {
            documentId
          }
        }
      }
    `),
    headers,
    { rowId: documentId, data: Buffer.from(binary).toString('base64') },
  )
  return documentId
}

// Prime the cache columns from the baseline variant's binary (Hocuspocus
// normally does this on sync; bypassed in these tests since we insert via
// GraphQL).
async function primeVariantCacheColumns(documentId: string) {
  const pool = getDbPool()
  const { rows } = await pool.query<{ data: Buffer }>(
    `select data from app_public.document_variant
     where id = app_private.baseline_variant_id($1)`,
    [documentId],
  )
  const binary = rows[0]!.data
  const { staticDoc, metadata } = serializeFromBinary(binary)
  await pool.query(
    `update app_public.document_variant
     set current_content = $1::jsonb,
         current_metadata = $2::jsonb,
         content_hash = $3
     where id = app_private.baseline_variant_id($4)`,
    [
      JSON.stringify(staticDoc),
      JSON.stringify(metadata),
      contentHash({ content: staticDoc, metadata }),
      documentId,
    ],
  )
}

function buildPageWithBanner(text: string) {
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
          content: [{ type: 'text', text }],
        },
      ],
    },
  })
  return { pageYdoc, pageDoc }
}

async function publishAndProcess(headers: Headers, documentId: string) {
  await primeVariantCacheColumns(documentId)

  await runAuthenticatedGraphQLQuery(
    graphql(`
      mutation SymResPublish($documentId: UUID!) {
        publishDocument(input: { pDocumentId: $documentId }) {
          result {
            rowId
          }
        }
      }
    `),
    headers,
    { documentId },
  )
}

const ResolvePublishedPageQuery = graphql(`
  query SymResPublishedPage($slugPath: String!) {
    resolvePublishedPage(slugPath: $slugPath) {
      __typename
      rowId
      slug
      resolvedDocument
    }
  }
`)

function readResolved<T extends { resolvedDocument?: unknown }>(
  node: T | null | undefined,
) {
  return node?.resolvedDocument
}

const ResolvePublishedSymbolQuery = graphql(`
  query SymResPublishedSymbol($slugPath: String!) {
    resolvePublishedSymbol(slugPath: $slugPath) {
      rowId
      slug
      resolvedDocument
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

const ResolveDraftSymbolQuery = graphql(`
  query SymResDraftSymbol($slugPath: String!, $variantId: UUID!) {
    resolveSymbol(slugPath: $slugPath) {
      ... on Symbol {
        rowId
        slug
        resolvedDocument(context: { variants: [$variantId] }, published: false)
      }
    }
  }
`)

async function currentDraftPublishId() {
  const pool = getDbPool()
  const {
    rows: [row],
  } = await pool.query<{ id: string }>(
    `select id from app_public.publish where status = 'draft' limit 1`,
  )
  if (!row?.id) {
    throw new Error('no draft publish exists')
  }
  return row.id
}

async function applyDraftPublishInline(publishId: string) {
  const pool = getDbPool()
  await pool.query(`select app_private.start_applying_publish($1)`, [publishId])
  const { rows: pending } = await pool.query<{
    id: string
    operation: string
  }>(`select * from app_private.list_pending_publish_ops($1)`, [publishId])
  for (const op of pending) {
    const fn =
      op.operation === 'publish_content'
        ? 'app_private.apply_publish_content'
        : op.operation === 'unpublish'
          ? 'app_private.apply_unpublish'
          : 'app_private.apply_tree_op'
    // oxlint-disable-next-line no-await-in-loop
    await pool.query(`select ${fn}($1)`, [op.id])
  }
  await pool.query(`select app_private.finish_publish($1)`, [publishId])
}

describe('resolve symbols e2e', () => {
  let publisherHeaders: Headers
  let serviceHeaders: Record<string, string>
  const cleanupIds: { table: string; id: string }[] = []

  beforeAll(async () => {
    serviceHeaders = await serviceBearerHeaders()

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
    for (const { table, id } of cleanupIds.toReversed()) {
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
              pNodeType: symbol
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
          addSymbolNode(input: { pSlug: $slug, pNodeType: folder }) {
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
    const { rowId } = await addSymbolNode(slug, docId, parentId)
    trackCleanup('symbol_tree', rowId)
    await publishAndProcess(publisherHeaders, docId)

    return { docId, rowId }
  }

  describe('page with symbol ref', () => {
    beforeAll(async () => {
      const symbol = await createAndPublishSymbol('resolve-cta', (doc) => {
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
      addSymbolRefNode(ydoc, 'root', symbol.docId)

      const pageDocId = await createDocumentRecord(
        publisherHeaders,
        Y.encodeStateAsUpdate(ydoc),
      )
      trackCleanup('document', pageDocId)
      const pageNodeId = await addPageNode('sym-ref-page', pageDocId)
      trackCleanup('document_tree', pageNodeId)
      await publishAndProcess(publisherHeaders, pageDocId)
    })

    test('resolvePublishedPage inlines symbol content', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        ResolvePublishedPageQuery,
        publisherHeaders,
        { slugPath: 'sym-ref-page' },
      )

      expect(result.errors).toBeUndefined()
      expect(
        sanitize(readResolved(result.data?.resolvePublishedPage)),
      ).toMatchSnapshot()
    })

    test('symbol ref children contain inlined content', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        ResolvePublishedPageQuery,
        serviceHeaders,
        { slugPath: 'sym-ref-page' },
      )

      expect(result.errors).toBeUndefined()
      const doc = readResolved(result.data?.resolvePublishedPage) as {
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
    let symbolDocId: string

    beforeAll(async () => {
      const folderId = await addSymbolFolder('resolve-nav')
      if (folderId) {
        trackCleanup('symbol_tree', folderId)
        trackCleanup('published_symbol_tree', folderId)
      }

      const created = await createAndPublishSymbol(
        'main-links',
        (doc) => {
          doc.addNode('root', 'Button', { label: 'Home', href: '/' })
          doc.addNode('root', 'Button', { label: 'About', href: '/about' })
        },
        folderId,
      )
      symbolDocId = created.docId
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

    test('resolves for the published-only service token', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        ResolvePublishedSymbolQuery,
        serviceHeaders,
        { slugPath: 'resolve-nav/main-links' },
      )

      expect(result.errors).toBeUndefined()
      const sym = result.data?.resolvePublishedSymbol as {
        slug: string
        resolvedDocument: unknown
      }
      expect(sym?.slug).toBe('main-links')
      expect(sym?.resolvedDocument).toBeDefined()
    })

    test('draft variant content stays blocked for the service token', async () => {
      const variantId = await baselineVariantId(getDbPool(), symbolDocId)

      const result = await runAuthenticatedGraphQLQuery(
        ResolveDraftSymbolQuery,
        serviceHeaders,
        { slugPath: 'resolve-nav/main-links', variantId },
      )

      expect(result.errors).toBeUndefined()
      const sym = result.data?.resolveSymbol as {
        slug: string
        resolvedDocument: unknown
      }
      expect(sym?.slug).toBe('main-links')
      expect(sym?.resolvedDocument).toBeNull()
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
      const { docId: innerDocId } = await createAndPublishSymbol(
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

      const { pageYdoc } = buildPageWithBanner('Top of page')
      addSymbolRefNode(pageYdoc, 'root', outerDocId)

      const pageDocId = await createDocumentRecord(
        publisherHeaders,
        Y.encodeStateAsUpdate(pageYdoc),
      )
      trackCleanup('document', pageDocId)
      const pageNodeId = await addPageNode('recursive-sym-page', pageDocId)
      trackCleanup('document_tree', pageNodeId)
      await publishAndProcess(publisherHeaders, pageDocId)
    })

    test('resolvePublishedPage inlines nested symbols recursively', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        ResolvePublishedPageQuery,
        publisherHeaders,
        { slugPath: 'recursive-sym-page' },
      )

      expect(result.errors).toBeUndefined()
      expect(
        sanitize(readResolved(result.data?.resolvePublishedPage)),
      ).toMatchSnapshot()
    })
  })

  describe('symbol containing nested symbol ref', () => {
    beforeAll(async () => {
      const { docId: innerDocId } = await createAndPublishSymbol(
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
      const { rowId: outerNodeId } = await addSymbolNode(
        'sym-nested-outer',
        outerDocId,
      )
      trackCleanup('symbol_tree', outerNodeId)
      await publishAndProcess(publisherHeaders, outerDocId)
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

  describe('editor flow: create_symbol_with_document + queue/apply publish', () => {
    // Mirrors what the "Create symbol" dialog does in the editor:
    //   1. Client mints the symbolId UUID, builds a Y.Doc subdoc with the
    //      original node's content, host doc gets a `$symbol-ref` pointing
    //      at the symbolId.
    //   2. A single `create_symbol_with_document` call persists the symbol
    //      document + baseline variant + symbol_tree row.
    //   3. Both page and symbol publish through the publish-queue: each
    //      gets a `publish_content` op (the page's tagged tree='document',
    //      the symbol's tagged tree='symbol'), and the worker applies them.
    let pageSlug: string

    beforeAll(async () => {
      const symbolId = crypto.randomUUID()
      const symbolYdoc = new Y.Doc({ guid: symbolId })
      const symbolDoc = createPageDocument({
        ydoc: symbolYdoc,
        registry: testRegistry,
      })
      symbolDoc.addNode('root', 'Button', {
        label: 'Symbol CTA',
        href: '/symbol',
      })
      const symbolBinary = Buffer.from(Y.encodeStateAsUpdate(symbolYdoc))

      const createSymRes = await runAuthenticatedGraphQLQuery(
        graphql(`
          mutation EditorFlowCreateSymbol(
            $symbolId: UUID!
            $data: Base64EncodedBinary!
            $name: String!
            $slug: String!
          ) {
            createSymbolWithDocument(
              input: {
                pSymbolId: $symbolId
                pData: $data
                pName: $name
                pSlug: $slug
              }
            ) {
              result {
                rowId
              }
            }
          }
        `),
        publisherHeaders,
        {
          symbolId,
          data: symbolBinary.toString('base64'),
          name: 'Editor Flow Symbol',
          slug: 'editor-flow-symbol',
        },
      )
      const symbolTreeRowId = (
        createSymRes.data as {
          createSymbolWithDocument: { result: { rowId: string } }
        }
      ).createSymbolWithDocument.result.rowId
      // symbol_tree row must be cleaned up BEFORE the document (FK +
      // shape-check constraint), so track it first; reverse-iteration in
      // afterAll then deletes the tree row first.
      trackCleanup('document', symbolId)
      trackCleanup('symbol_tree', symbolTreeRowId)

      const { pageYdoc } = buildPageWithBanner('Hello')
      addSymbolRefNode(pageYdoc, 'root', symbolId)
      const pageDocId = await createDocumentRecord(
        publisherHeaders,
        Y.encodeStateAsUpdate(pageYdoc),
      )
      trackCleanup('document', pageDocId)

      pageSlug = `editor-flow-page-${Math.random().toString(36).slice(2, 8)}`
      const pageNodeId = await addPageNode(pageSlug, pageDocId)
      trackCleanup('document_tree', pageNodeId)

      for (const docId of [symbolId, pageDocId]) {
        // oxlint-disable-next-line no-await-in-loop
        await primeVariantCacheColumns(docId)
      }

      // Publish both via the queue + worker-dispatch flow (matches the
      // "Publish" button in the editor).
      const draftId = await currentDraftPublishId()
      await runAuthenticatedGraphQLQuery(
        graphql(`
          mutation EditorFlowQueueSym($variantId: UUID!) {
            queueVariantPublishContent(input: { pVariantId: $variantId }) {
              result {
                operation
              }
            }
          }
        `),
        publisherHeaders,
        { variantId: symbolId },
      )
      await runAuthenticatedGraphQLQuery(
        graphql(`
          mutation EditorFlowQueuePage($variantId: UUID!) {
            queueVariantPublishContent(input: { pVariantId: $variantId }) {
              result {
                operation
              }
            }
          }
        `),
        publisherHeaders,
        { variantId: pageDocId },
      )
      await applyDraftPublishInline(draftId)
    })

    test('resolvePublishedPage inlines the symbol created via the new flow', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        ResolvePublishedPageQuery,
        serviceHeaders,
        { slugPath: pageSlug },
      )
      expect(result.errors).toBeUndefined()
      const doc = readResolved(result.data?.resolvePublishedPage) as {
        root: Array<{ type: string; symbolId?: string; children?: unknown[] }>
      }
      expect(doc.root).toHaveLength(2)
      expect(doc.root[0]!.type).toBe('Banner')
      expect(doc.root[1]!.type).toBe('$symbol-ref')
      expect((doc.root[1]!.children as Array<{ type: string }>)[0]!.type).toBe(
        'Button',
      )
      expect(
        (
          doc.root[1]!.children as Array<{
            type: string
            props: { label: string }
          }>
        )[0]!.props.label,
      ).toBe('Symbol CTA')
    })
  })

  describe('symbol in the trash', () => {
    const pageSlug = 'trashed-sym-page'

    const ResolveDraftPageQuery = graphql(`
      query SymResDraftPage($slugPath: String!) {
        resolvePage(slugPath: $slugPath) {
          ... on PageNode {
            resolvedDocument(published: false)
            inlinedSymbolIds(published: false)
          }
        }
      }
    `)

    beforeAll(async () => {
      const symbol = await createAndPublishSymbol('trashed-cta', (doc) => {
        doc.addNode('root', 'Button', { label: 'Trashed CTA' })
      })
      const { pageYdoc } = buildPageWithBanner('Embeds a trashed symbol')
      addSymbolRefNode(pageYdoc, 'root', symbol.docId)
      const pageDocId = await createDocumentRecord(
        publisherHeaders,
        Y.encodeStateAsUpdate(pageYdoc),
      )
      trackCleanup('document', pageDocId)
      trackCleanup('document_tree', await addPageNode(pageSlug, pageDocId))
      await publishAndProcess(publisherHeaders, pageDocId)

      await runAuthenticatedGraphQLQuery(
        graphql(`
          mutation SymResTrashSymbol($nodeId: UUID!) {
            deleteSymbolNode(input: { pNodeId: $nodeId }) {
              result
            }
          }
        `),
        publisherHeaders,
        { nodeId: symbol.rowId },
      )
    })

    test('a draft read inlines nothing for it', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        ResolveDraftPageQuery,
        publisherHeaders,
        { slugPath: pageSlug },
      )

      expect(result.errors).toBeUndefined()
      const page = result.data?.resolvePage as {
        resolvedDocument: {
          root: Array<{ type: string; children?: unknown[] }>
        }
        inlinedSymbolIds: string[]
      }
      expect(page.resolvedDocument.root[1]).toMatchObject({
        type: '$symbol-ref',
        children: [],
      })
      expect(page.inlinedSymbolIds).toEqual([])
    })
  })

  test('loads each nested symbol once however often it is referenced', async () => {
    async function referencingTwice(symbolId?: string) {
      const { pageYdoc } = buildPageWithBanner('nested')
      if (symbolId) {
        addSymbolRefNode(pageYdoc, 'root', symbolId)
        addSymbolRefNode(pageYdoc, 'root', symbolId)
      }
      const docId = await createDocumentRecord(
        publisherHeaders,
        Y.encodeStateAsUpdate(pageYdoc),
      )
      trackCleanup('document', docId)
      await primeVariantCacheColumns(docId)
      return docId
    }
    const pageId = await referencingTwice(
      await referencingTwice(await referencingTwice()),
    )

    const queriedIds: string[][] = []
    await withUser(async (client) => {
      const recording = {
        query: (config: { text: string; values: [string[], unknown] }) => {
          queriedIds.push(config.values[0])
          return client.query(config)
        },
      }
      await resolveDocumentJson(recording as unknown as PgClient, pageId, {
        context: {},
        published: false,
        publishedSymbols: false,
      })
    })
    expect(queriedIds.flat()).toHaveLength(3)
    expect(new Set(queriedIds.flat()).size).toBe(3)
  })
})
