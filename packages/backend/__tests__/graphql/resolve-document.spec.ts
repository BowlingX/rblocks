import { createPageDocument } from '@rblocks/core/cms'
import { defineComponent, field } from '@rblocks/core/schema'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import * as Y from 'yjs'

import { graphql } from '#gql/gql.js'
import { contentHash } from '#lib/content-hash.js'
import { serializeFromBinary } from '#lib/serialize.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import { sanitize } from '../helpers/sanitize.js'
import {
  createTestUser,
  loginTestUser,
  runAnonymousGraphQLQuery,
  runAuthenticatedGraphQLQuery,
  runGraphQLQuery,
  serviceBearerHeaders,
  setUserRole,
  setup,
} from '../helpers/utils.js'

setup()

const heroSchema = defineComponent({
  type: 'Hero',
  props: field.object({
    title: field.string(),
    subtitle: field.string().optional(),
  }),
})

const textSchema = defineComponent({
  type: 'Text',
  props: field.object({
    body: field.richtext(),
  }),
})

const cardSchema = defineComponent({
  type: 'Card',
  props: field.object({
    heading: field.string(),
    description: field.richtext({ singleBlock: { tag: 'paragraph' } }),
    imageUrl: field.string().optional(),
  }),
})

const containerSchema = defineComponent({
  type: 'Container',
  props: field.object({
    layout: field.enum({ options: ['row', 'column'] }),
  }),
  slots: { content: { label: 'Content' } },
})

const testRegistry = {
  Hero: heroSchema,
  Text: textSchema,
  Card: cardSchema,
  Container: containerSchema,
}

function createTestDocument() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: testRegistry })

  doc.addNode('root', 'Hero', {
    title: 'Welcome to Our Site',
    subtitle: 'Build something amazing',
  })

  const containerId = doc.addNode('root', 'Container', { layout: 'row' })
  const slotId = `${containerId}:content`

  doc.addNode(slotId, 'Card', {
    heading: 'Feature One',
    description: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'First feature description' }],
        },
      ],
    },
    imageUrl: 'https://example.com/img1.jpg',
  })

  doc.addNode(slotId, 'Card', {
    heading: 'Feature Two',
    description: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Second feature description' }],
        },
      ],
    },
  })

  doc.addNode('root', 'Text', {
    body: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Contact us for ' },
            {
              type: 'text',
              marks: [{ type: 'bold' }],
              text: 'more information.',
            },
          ],
        },
      ],
    },
  })

  return Y.encodeStateAsUpdate(ydoc)
}

const ResolvePublishedPageQuery = graphql(`
  query ResolvePublishedPage($slugPath: String!) {
    resolvePublishedPage(slugPath: $slugPath) {
      __typename
      rowId
      slug
      slugPath
      resolvedDocument
    }
  }
`)

function readResolved(node: unknown) {
  if (!node || typeof node !== 'object') return
  return (node as { resolvedDocument?: unknown }).resolvedDocument
}

function titleOf(node: { resolvedDocument?: unknown } | null | undefined) {
  const resolved = node?.resolvedDocument as
    | { root: Array<{ props: { title: string } }> }
    | null
    | undefined
  return resolved?.root?.[0]?.props?.title
}

function symbolTitleOf(
  node: { resolvedDocument?: unknown } | null | undefined,
) {
  const resolved = node?.resolvedDocument as
    | {
        root: Array<{
          props: { title?: string }
          children: Array<{ props: { title: string } }>
        }>
      }
    | null
    | undefined
  return resolved?.root?.[1]?.children?.[0]?.props?.title
}

function heroDoc(title: string, symbolId?: string) {
  const root: unknown[] = [
    { id: 'h', type: 'Hero', props: { title }, children: [] },
  ]
  if (symbolId) {
    root.push({
      id: 'sr',
      type: '$symbol-ref',
      props: {},
      symbolId,
      children: [],
    })
  }
  return JSON.stringify({ root })
}

const ResolvePageQuery = graphql(`
  query ResolvePage($slugPath: String!) {
    resolvePage(slugPath: $slugPath) {
      __typename
      rowId
      slug
      ... on PageNode {
        slugPath
        resolvedDocument
      }
    }
  }
`)

describe('resolve document e2e', () => {
  let publisherHeaders: Headers
  let userHeaders: Headers
  let serviceHeaders: Record<string, string>
  let docId: string
  let pageNodeId: string

  beforeAll(async () => {
    serviceHeaders = await serviceBearerHeaders()

    const publisher = await createTestUser(
      'resolve-pub@test.com',
      'password',
      'Publisher',
    )
    await setUserRole(publisher.id, 'publisher')
    const pLogin = await loginTestUser(publisher.id)
    publisherHeaders = pLogin.headers

    const user = await createTestUser(
      'resolve-user@test.com',
      'password',
      'User',
    )
    const uLogin = await loginTestUser(user.id)
    userHeaders = uLogin.headers

    const binary = createTestDocument()

    docId = crypto.randomUUID()
    await runAuthenticatedGraphQLQuery(
      graphql(`
        mutation ResolveCreateDoc($rowId: UUID!, $data: Base64EncodedBinary!) {
          createDocumentWithContent(input: { pRowId: $rowId, pData: $data }) {
            result {
              documentId
            }
          }
        }
      `),
      publisherHeaders,
      { rowId: docId, data: Buffer.from(binary).toString('base64') },
    )

    const addPage = await runAuthenticatedGraphQLQuery(
      graphql(`
        mutation ResolveAddPage($slug: String!, $documentId: UUID) {
          addTreeNode(input: { pSlug: $slug, pDocumentId: $documentId }) {
            result {
              rowId
            }
          }
        }
      `),
      publisherHeaders,
      { slug: 'e2e-resolve', documentId: docId },
    )
    pageNodeId = (
      addPage.data as {
        addTreeNode: { result: { rowId: string } }
      }
    ).addTreeNode.result.rowId

    // Prime the cache columns (normally done by Hocuspocus on sync) before publishing.
    const { staticDoc, metadata } = serializeFromBinary(Buffer.from(binary))
    const hash = contentHash({ content: staticDoc, metadata })
    const pool = getDbPool()
    await pool.query(
      `update app_public.document_variant
       set current_content = $1::jsonb,
           current_metadata = $2::jsonb,
           content_hash = $3
       where id = app_private.baseline_variant_id($4)`,
      [JSON.stringify(staticDoc), JSON.stringify(metadata), hash, docId],
    )

    await runAuthenticatedGraphQLQuery(
      graphql(`
        mutation ResolvePublish($documentId: UUID!) {
          publishDocument(input: { pDocumentId: $documentId }) {
            result {
              rowId
            }
          }
        }
      `),
      publisherHeaders,
      { documentId: docId },
    )
  })

  afterAll(async () => {
    const pool = getDbPool()
    await pool.query(`delete from app_public.document_tree where id = $1`, [
      pageNodeId,
    ])
    await pool.query(`delete from app_public.document where id = $1`, [docId])
  })

  test('resolvePublishedPage returns fully resolved document', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      ResolvePublishedPageQuery,
      publisherHeaders,
      { slugPath: 'e2e-resolve' },
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.resolvePublishedPage?.slug).toBe('e2e-resolve')
    expect(
      sanitize(readResolved(result.data?.resolvePublishedPage)),
    ).toMatchSnapshot()
  })

  test('resolvePublishedPage works for the service role', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      ResolvePublishedPageQuery,
      serviceHeaders,
      { slugPath: 'e2e-resolve' },
    )

    expect(result.errors).toBeUndefined()
    expect(readResolved(result.data?.resolvePublishedPage)).toBeDefined()
  })

  test('resolvePublishedPage is rejected for anonymous users', async () => {
    const result = await runAnonymousGraphQLQuery(ResolvePublishedPageQuery, {
      slugPath: 'e2e-resolve',
    })

    expect(result.errors).toBeDefined()
  })

  test('resolvePublishedPage handles leading slash', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      ResolvePublishedPageQuery,
      publisherHeaders,
      { slugPath: '/e2e-resolve' },
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.resolvePublishedPage?.slug).toBe('e2e-resolve')
    expect(readResolved(result.data?.resolvePublishedPage)).toBeDefined()
  })

  test('resolvePublishedPage serves from the published mirror, not the draft', async () => {
    // "Renamed but not republished": the published slug must keep resolving and
    // never pick up the draft slug; restored at the end for the shared fixture.
    await using owner = await openOwnerClient()
    await owner.client.query(
      `update app_public.document_tree set slug = 'renamed-in-draft'
       where slug = 'e2e-resolve'`,
    )

    try {
      const result = await runAuthenticatedGraphQLQuery(
        ResolvePublishedPageQuery,
        serviceHeaders,
        { slugPath: 'e2e-resolve' },
      )

      expect(result.errors).toBeUndefined()
      // Resolves from published_tree, so we still see the published slug.
      expect(result.data?.resolvePublishedPage?.slug).toBe('e2e-resolve')
      expect(readResolved(result.data?.resolvePublishedPage)).toBeDefined()
    } finally {
      await owner.client.query(
        `update app_public.document_tree set slug = 'e2e-resolve'
         where slug = 'renamed-in-draft'`,
      )
    }
  })

  test('resolvePage returns document for authenticated users', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      ResolvePageQuery,
      userHeaders,
      { slugPath: 'e2e-resolve' },
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.resolvePage?.slug).toBe('e2e-resolve')
    expect(readResolved(result.data?.resolvePage)).toBeDefined()
  })

  test('service role only sees published document variants via RLS', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      graphql(`
        query ServiceVariantQuery {
          documentVariants {
            nodes {
              rowId
              status
            }
          }
        }
      `),
      serviceHeaders,
    )

    expect(result.errors).toBeUndefined()
    const nodes = (result.data?.documentVariants?.nodes ?? []) as Array<{
      status: string
    }>
    for (const node of nodes) {
      expect(node.status).toBe('published')
    }
  })

  describe('draft variant resolution (pinned variant)', () => {
    const ResolvePageWithVariantQuery = graphql(`
      query ResolvePageWithVariant(
        $slugPath: String!
        $context: DocumentVariantContextInput
      ) {
        resolvePage(slugPath: $slugPath) {
          __typename
          ... on PageNode {
            resolvedDocument(context: $context, published: false)
          }
        }
      }
    `)

    let christmasVariantId: string

    beforeAll(async () => {
      const pool = getDbPool()
      // Raw insert; create_document_variant needs the authenticated path. The
      // published copy differs from the draft so current_content provably wins.
      const { rows } = await pool.query<{ id: string }>(
        `insert into app_public.document_variant
           (document_id, display_name, start_at, end_at,
            order_index, data, published_data, published_metadata,
            published_at, status)
         values ($1, 'Christmas',
                 now() - interval '1 hour', now() + interval '1 hour',
                 'b0', '\\x'::bytea, $2::jsonb, $3::jsonb, now(), 'published')
         returning id`,
        [
          docId,
          JSON.stringify({
            root: [
              {
                id: 'x',
                type: 'Hero',
                props: { title: 'CHRISTMAS' },
                children: [],
              },
            ],
          }),
          JSON.stringify({ name: 'Christmas page' }),
        ],
      )
      christmasVariantId = rows[0]!.id
    })

    afterAll(async () => {
      const pool = getDbPool()
      await pool.query(
        `delete from app_public.document_variant where id = $1`,
        [christmasVariantId],
      )
    })

    test('resolvePage with a pinned variant returns its draft content', async () => {
      const pool = getDbPool()
      // Christmas variant's draft content differs from its published copy.
      await pool.query(
        `update app_public.document_variant
         set current_content = $1::jsonb,
             content_hash = 'h-christmas-draft'
         where id = $2`,
        [
          JSON.stringify({
            root: [
              {
                id: 'd',
                type: 'Hero',
                props: { title: 'CHRISTMAS-DRAFT' },
                children: [],
              },
            ],
          }),
          christmasVariantId,
        ],
      )
      const result = await runAuthenticatedGraphQLQuery(
        ResolvePageWithVariantQuery,
        publisherHeaders,
        {
          slugPath: 'e2e-resolve',
          context: { variants: [christmasVariantId] },
        },
      )
      expect(result.errors).toBeUndefined()
      const node = result.data?.resolvePage
      const resolved = (
        node?.__typename === 'PageNode' ? node.resolvedDocument : undefined
      ) as { root: Array<{ props: { title: string } }> } | undefined
      expect(resolved?.root?.[0]?.props?.title).toBe('CHRISTMAS-DRAFT')
    })
  })

  describe('scheduled takeover (baseline with end date + scheduled variant)', () => {
    const ResolveScheduledPageAtQuery = graphql(`
      query ResolveScheduledPageAt(
        $slugPath: String!
        $at: Datetime
        $variants: [UUID]
      ) {
        resolvePublishedPage(slugPath: $slugPath) {
          __typename
          resolvedDocument(context: { at: $at, variants: $variants })
          document {
            resolvedVariant(pContext: { at: $at }) {
              rowId
              displayName
            }
          }
        }
      }
    `)

    const SLUG = 'e2e-schedule'
    const SCHEDULED_START = '2030-06-01T12:00:00Z'
    const BASELINE_END = '2030-06-01T13:00:00Z'
    const SCHEDULED_END = '2030-06-01T18:00:00Z'

    const BEFORE_START = '2030-06-01T10:00:00Z'
    const DURING_OVERLAP = '2030-06-01T12:30:00Z'
    const AFTER_BASELINE_END = '2030-06-01T14:00:00Z'
    const AFTER_ALL_WINDOWS = '2030-06-01T19:00:00Z'

    let scheduleDocId: string
    let schedulePageId: string
    let scheduleBaselineId: string
    let scheduledVariantId: string
    let draftVariantId: string

    beforeAll(async () => {
      const binary = createTestDocument()
      scheduleDocId = crypto.randomUUID()
      await runAuthenticatedGraphQLQuery(
        graphql(`
          mutation ScheduleCreateDoc(
            $rowId: UUID!
            $data: Base64EncodedBinary!
          ) {
            createDocumentWithContent(input: { pRowId: $rowId, pData: $data }) {
              result {
                documentId
              }
            }
          }
        `),
        publisherHeaders,
        { rowId: scheduleDocId, data: Buffer.from(binary).toString('base64') },
      )
      const addPage = await runAuthenticatedGraphQLQuery(
        graphql(`
          mutation ScheduleAddPage($slug: String!, $documentId: UUID) {
            addTreeNode(input: { pSlug: $slug, pDocumentId: $documentId }) {
              result {
                rowId
              }
            }
          }
        `),
        publisherHeaders,
        { slug: SLUG, documentId: scheduleDocId },
      )
      schedulePageId = (
        addPage.data as { addTreeNode: { result: { rowId: string } } }
      ).addTreeNode.result.rowId

      const { staticDoc, metadata } = serializeFromBinary(Buffer.from(binary))
      const pool = getDbPool()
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
          scheduleDocId,
        ],
      )
      await runAuthenticatedGraphQLQuery(
        graphql(`
          mutation SchedulePublish($documentId: UUID!) {
            publishDocument(input: { pDocumentId: $documentId }) {
              result {
                rowId
              }
            }
          }
        `),
        publisherHeaders,
        { documentId: scheduleDocId },
      )

      const baseline = await pool.query<{ id: string }>(
        `update app_public.document_variant
         set end_at = $1
         where id = app_private.baseline_variant_id($2)
         returning id`,
        [BASELINE_END, scheduleDocId],
      )
      scheduleBaselineId = baseline.rows[0]!.id

      const scheduled = await pool.query<{ id: string }>(
        `insert into app_public.document_variant
           (document_id, display_name, start_at, end_at,
            order_index, data, published_data, published_at, status)
         values ($1, 'Scheduled', $2, $3,
                 'm0', '\\x'::bytea, $4::jsonb, now(), 'published')
         returning id`,
        [
          scheduleDocId,
          SCHEDULED_START,
          SCHEDULED_END,
          JSON.stringify({
            root: [
              {
                id: 's',
                type: 'Hero',
                props: { title: 'SCHEDULED' },
                children: [],
              },
            ],
          }),
        ],
      )
      scheduledVariantId = scheduled.rows[0]!.id

      // Unpublished variant with the highest order_index and an open-ended
      // window; must never win resolution.
      const draft = await pool.query<{ id: string }>(
        `insert into app_public.document_variant
           (document_id, display_name, start_at, order_index, data, status)
         values ($1, 'Draft schedule', $2, 'z0', '\\x'::bytea, 'draft')
         returning id`,
        [scheduleDocId, SCHEDULED_START],
      )
      draftVariantId = draft.rows[0]!.id
    })

    afterAll(async () => {
      const pool = getDbPool()
      await pool.query(`delete from app_public.document_tree where id = $1`, [
        schedulePageId,
      ])
      await pool.query(`delete from app_public.document where id = $1`, [
        scheduleDocId,
      ])
    })

    async function resolveAt(at: string) {
      const result = await runAuthenticatedGraphQLQuery(
        ResolveScheduledPageAtQuery,
        serviceHeaders,
        { slugPath: SLUG, at },
      )
      expect(result.errors).toBeUndefined()
      return result.data?.resolvePublishedPage
    }

    test('before the scheduled window the baseline resolves', async () => {
      const node = await resolveAt(BEFORE_START)
      expect(node?.document?.resolvedVariant?.rowId).toBe(scheduleBaselineId)
      expect(titleOf(node)).toBe('Welcome to Our Site')
    })

    test('explicit nulls resolve at the current time without pins instead of excluding scheduled variants', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        ResolveScheduledPageAtQuery,
        serviceHeaders,
        { slugPath: SLUG, at: null, variants: null },
      )
      expect(result.errors).toBeUndefined()
      const node = result.data?.resolvePublishedPage
      expect(node?.document?.resolvedVariant?.rowId).toBe(scheduleBaselineId)
      expect(titleOf(node)).toBe('Welcome to Our Site')
    })

    test('while both windows overlap the higher order_index wins', async () => {
      const node = await resolveAt(DURING_OVERLAP)
      expect(node?.document?.resolvedVariant?.rowId).toBe(scheduledVariantId)
      expect(titleOf(node)).toBe('SCHEDULED')
    })

    test('reordering the baseline above the scheduled variant flips the overlap winner', async () => {
      const pool = getDbPool()
      await pool.query(
        `update app_public.document_variant set order_index = 'z9' where id = $1`,
        [scheduleBaselineId],
      )
      try {
        const node = await resolveAt(DURING_OVERLAP)
        expect(node?.document?.resolvedVariant?.rowId).toBe(scheduleBaselineId)
        expect(titleOf(node)).toBe('Welcome to Our Site')
      } finally {
        await pool.query(
          `update app_public.document_variant set order_index = 'a0' where id = $1`,
          [scheduleBaselineId],
        )
      }
    })

    test('after the baseline end date the published scheduled variant takes over', async () => {
      const node = await resolveAt(AFTER_BASELINE_END)
      expect(node?.document?.resolvedVariant?.rowId).toBe(scheduledVariantId)
      expect(titleOf(node)).toBe('SCHEDULED')
    })

    test('an unpublished variant cannot take over; the page stops resolving once every published window lapsed', async () => {
      const node = await resolveAt(AFTER_ALL_WINDOWS)
      expect(node?.__typename).toBe('PublishedTree')
      expect(node?.document?.resolvedVariant?.rowId).not.toBe(draftVariantId)
      expect(node?.document?.resolvedVariant).toBeNull()
      expect(node?.resolvedDocument).toBeNull()
    })
  })

  describe('draft resolution with simulated date (preview)', () => {
    const PreviewResolveDocumentQuery = graphql(`
      query PreviewResolveDocument(
        $documentId: UUID!
        $context: DocumentVariantContextInput
        $publishedSymbols: Boolean
      ) {
        document(rowId: $documentId) {
          rowId
          resolvedDocument(
            context: $context
            published: false
            publishedSymbols: $publishedSymbols
          )
          inlinedSymbolIds(
            context: $context
            published: false
            publishedSymbols: $publishedSymbols
          )
          resolvedVariant(pContext: $context, pPublished: false) {
            rowId
            draftMetadata
          }
        }
      }
    `)

    // Derived from now() so the 'without at' test can never drift into the
    // window as wall-clock time advances.
    const YEAR_MS = 365 * 24 * 3600 * 1000
    const WINDOW_START = new Date(Date.now() + YEAR_MS).toISOString()
    const WINDOW_END = new Date(Date.now() + 2 * YEAR_MS).toISOString()
    const INSIDE_WINDOW = new Date(Date.now() + 1.5 * YEAR_MS).toISOString()
    const BEFORE_WINDOW = new Date(Date.now() + 0.5 * YEAR_MS).toISOString()

    let previewPageDocId: string
    let symbolDocId: string
    let pageVariantId: string
    let scheduledSymbolVariantId: string

    beforeAll(async () => {
      const binary = createTestDocument()
      const pool = getDbPool()

      previewPageDocId = crypto.randomUUID()
      symbolDocId = crypto.randomUUID()
      for (const rowId of [previewPageDocId, symbolDocId]) {
        // oxlint-disable-next-line no-await-in-loop
        await runAuthenticatedGraphQLQuery(
          graphql(`
            mutation PreviewCreateDoc(
              $rowId: UUID!
              $data: Base64EncodedBinary!
            ) {
              createDocumentWithContent(
                input: { pRowId: $rowId, pData: $data }
              ) {
                result {
                  documentId
                }
              }
            }
          `),
          publisherHeaders,
          { rowId, data: Buffer.from(binary).toString('base64') },
        )
      }

      await pool.query(
        `update app_public.document_variant
         set current_content = $1::jsonb
         where id = app_private.baseline_variant_id($2)`,
        [heroDoc('SYMBOL-BASELINE'), symbolDocId],
      )

      const scheduled = await pool.query<{ id: string }>(
        `insert into app_public.document_variant
           (document_id, display_name, start_at, end_at, order_index,
            data, current_content, published_data, published_at, status)
         values ($1, 'Symbol takeover', $2, $3, 'm0',
                 '\\x'::bytea, $4::jsonb, $5::jsonb, now(), 'published')
         returning id`,
        [
          symbolDocId,
          WINDOW_START,
          WINDOW_END,
          heroDoc('SYMBOL-SCHEDULED-DRAFT'),
          heroDoc('SYMBOL-SCHEDULED-PUB'),
        ],
      )
      scheduledSymbolVariantId = scheduled.rows[0]!.id

      const pageVariant = await pool.query<{ id: string }>(
        `insert into app_public.document_variant
           (document_id, display_name, order_index, data,
            current_content, current_metadata, status)
         values ($1, 'Preview variant', 'b0', '\\x'::bytea,
                 $2::jsonb, '{"title": "Draft meta"}'::jsonb, 'draft')
         returning id`,
        [previewPageDocId, heroDoc('PAGE-VARIANT', symbolDocId)],
      )
      pageVariantId = pageVariant.rows[0]!.id
    })

    afterAll(async () => {
      const pool = getDbPool()
      await pool.query(
        `delete from app_public.document where id = any($1::uuid[])`,
        [[previewPageDocId, symbolDocId]],
      )
    })

    async function resolvePreview(
      at: string | null,
      publishedSymbols?: boolean,
      variants = [pageVariantId],
    ) {
      const result = await runAuthenticatedGraphQLQuery(
        PreviewResolveDocumentQuery,
        userHeaders,
        {
          documentId: previewPageDocId,
          context: { at, variants },
          publishedSymbols: publishedSymbols ?? null,
        },
      )
      expect(result.errors).toBeUndefined()
      return result.data?.document
    }

    test('inside the window the scheduled symbol variant resolves with its draft content', async () => {
      const node = await resolvePreview(INSIDE_WINDOW)
      expect(titleOf(node)).toBe('PAGE-VARIANT')
      expect(symbolTitleOf(node ?? null)).toBe('SYMBOL-SCHEDULED-DRAFT')
      expect(node?.inlinedSymbolIds).toContain(symbolDocId)
    })

    test('outside the window the symbol baseline resolves', async () => {
      const node = await resolvePreview(BEFORE_WINDOW)
      expect(titleOf(node)).toBe('PAGE-VARIANT')
      expect(symbolTitleOf(node ?? null)).toBe('SYMBOL-BASELINE')
    })

    test('without at the current time applies', async () => {
      const node = await resolvePreview(null)
      expect(titleOf(node)).toBe('PAGE-VARIANT')
      expect(symbolTitleOf(node ?? null)).toBe('SYMBOL-BASELINE')
    })

    test('publishedSymbols inlines the published symbol content under a draft root', async () => {
      const node = await resolvePreview(INSIDE_WINDOW, true)
      expect(titleOf(node)).toBe('PAGE-VARIANT')
      expect(symbolTitleOf(node ?? null)).toBe('SYMBOL-SCHEDULED-PUB')
      expect(node?.inlinedSymbolIds).toContain(symbolDocId)
    })

    test('publishedSymbols drops symbols with nothing published at the moment', async () => {
      const node = await resolvePreview(BEFORE_WINDOW, true)
      expect(titleOf(node)).toBe('PAGE-VARIANT')
      expect(symbolTitleOf(node ?? null)).toBeUndefined()
      expect(node?.inlinedSymbolIds).toEqual([])
    })

    test('Document.resolvedDocument resolves a symbol document standalone', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        PreviewResolveDocumentQuery,
        userHeaders,
        { documentId: symbolDocId, context: { variants: [symbolDocId] } },
      )
      expect(result.errors).toBeUndefined()
      expect(titleOf(result.data?.document)).toBe('SYMBOL-BASELINE')
    })

    test('the scheduled variant itself resolves standalone when pinned', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        PreviewResolveDocumentQuery,
        userHeaders,
        {
          documentId: symbolDocId,
          context: { variants: [scheduledSymbolVariantId] },
        },
      )
      expect(result.errors).toBeUndefined()
      expect(titleOf(result.data?.document)).toBe('SYMBOL-SCHEDULED-DRAFT')
    })

    test('anonymous users cannot resolve draft content', async () => {
      const result = await runAnonymousGraphQLQuery(
        PreviewResolveDocumentQuery,
        {
          documentId: previewPageDocId,
          context: { variants: [pageVariantId] },
        },
      )
      expect(result.data?.document?.resolvedDocument ?? null).toBeNull()
    })

    test('a pinned symbol variant is inlined outside its window, and the pinned variant carries its draft meta', async () => {
      const node = await resolvePreview(BEFORE_WINDOW, false, [
        pageVariantId,
        scheduledSymbolVariantId,
      ])
      expect(symbolTitleOf(node ?? null)).toBe('SYMBOL-SCHEDULED-DRAFT')
      expect(node?.resolvedVariant).toEqual({
        rowId: pageVariantId,
        draftMetadata: { title: 'Draft meta' },
      })
    })

    test('a token reading published content gets no drafts', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        PreviewResolveDocumentQuery,
        serviceHeaders,
        {
          documentId: previewPageDocId,
          context: { variants: [pageVariantId] },
        },
      )
      expect(result.data?.document?.resolvedDocument ?? null).toBeNull()
      expect(result.data?.document?.resolvedVariant ?? null).toBeNull()
    })
  })
})

describe('draft content columns stay un-exposed via GraphQL', () => {
  const DRAFT_COLUMN_FIELDS = [
    'data',
    'currentContent',
    'currentMetadata',
    'contentHash',
  ]

  test('DocumentVariant exposes no raw draft column field', async () => {
    const result = await runGraphQLQuery({
      query: `query { __type(name: "DocumentVariant") { fields { name } } }`,
    })
    expect(result.errors).toBeUndefined()
    const fields = (
      result.data as { __type: { fields: { name: string }[] } }
    ).__type.fields.map((field) => field.name)
    expect(fields.length).toBeGreaterThan(0)
    for (const hidden of DRAFT_COLUMN_FIELDS) {
      expect(fields).not.toContain(hidden)
    }
  })
})
