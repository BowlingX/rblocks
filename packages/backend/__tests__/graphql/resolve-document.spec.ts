import { createPageDocument } from '@rblocks/core/cms'
import { defineComponent, field } from '@rblocks/core/schema'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import * as Y from 'yjs'

import { graphql } from '#gql/gql.js'
import { contentHash } from '#lib/canonical-json.js'
import { serializeFromBinary } from '#lib/serialize.js'

import {
  createTestUser,
  loginTestUser,
  openOwnerClient,
  runAnonymousGraphQLQuery,
  runAuthenticatedGraphQLQuery,
  runGraphQLQuery,
  sanitize,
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

    // Prime the cache columns (Hocuspocus would normally do this on sync)
    // then publish synchronously.
    const { staticDoc, symbolRefs, metadata } = serializeFromBinary(
      Buffer.from(binary),
    )
    const hash = contentHash({ content: staticDoc, metadata })
    const pool = getDbPool()
    await pool.query(
      `update app_public.document_variant
       set current_content = $1::jsonb,
           current_metadata = $2::jsonb,
           current_symbol_refs = $3::uuid[],
           content_hash = $4
       where id = app_private.baseline_variant_id($5)`,
      [
        JSON.stringify(staticDoc),
        JSON.stringify(metadata),
        symbolRefs,
        hash,
        docId,
      ],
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
    // Simulate "draft was renamed but not republished": flip the draft
    // document_tree.slug. published_tree still has slug='e2e-resolve', so
    // anonymous resolution of that URL must keep working (and must NOT pick
    // up the new draft slug). Restore the original at the end so the
    // shared fixture survives for the next tests in this suite.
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

  describe('variant-aware resolution', () => {
    const ResolvePublishedPageAtQuery = graphql(`
      query ResolvePublishedPageAt($slugPath: String!, $at: Datetime) {
        resolvePublishedPage(slugPath: $slugPath, at: $at) {
          __typename
          slugPath
          resolvedDocument(at: $at)
          activeVariant(at: $at) {
            rowId
            displayName
          }
        }
      }
    `)

    const ResolvePageWithVariantQuery = graphql(`
      query ResolvePageWithVariant($slugPath: String!, $variantId: UUID) {
        resolvePage(slugPath: $slugPath, variantId: $variantId) {
          __typename
          ... on PageNode {
            resolvedDocument(variantId: $variantId)
          }
        }
      }
    `)

    let christmasVariantId: string

    beforeAll(async () => {
      const pool = getDbPool()
      // Insert christmas variant directly (test is running as schema owner;
      // create_document_variant goes through the authenticated path which the
      // raw pool can't satisfy). Window covers "now".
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

    test('resolvePublishedPage with at inside window returns the active non-default variant', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        ResolvePublishedPageAtQuery,
        serviceHeaders,
        {
          slugPath: 'e2e-resolve',
          at: new Date().toISOString(),
        },
      )
      expect(result.errors).toBeUndefined()
      const node = result.data?.resolvePublishedPage
      expect(node?.__typename).toBe('PublishedTree')
      const resolved = node?.resolvedDocument as
        | { root: Array<{ props: { title: string } }> }
        | undefined
      expect(resolved?.root?.[0]?.props?.title).toBe('CHRISTMAS')
      const active = node?.activeVariant
      expect(active?.rowId).toBe(christmasVariantId)
      expect(active?.displayName).toBe('Christmas')
    })

    test('resolvePublishedPage with at outside window falls back to baseline', async () => {
      const result = await runAuthenticatedGraphQLQuery(
        ResolvePublishedPageAtQuery,
        serviceHeaders,
        {
          slugPath: 'e2e-resolve',
          at: new Date(Date.now() + 86_400_000).toISOString(),
        },
      )
      expect(result.errors).toBeUndefined()
      const node = result.data?.resolvePublishedPage
      const resolved = node?.resolvedDocument as
        | { root: Array<{ props: { title: string } }> }
        | undefined
      expect(resolved?.root?.[0]?.props?.title).not.toBe('CHRISTMAS')
      const active = node?.activeVariant
      // Baseline variant — the one with the lowest order_index ('a0' from
      // create_document_with_content) — which is distinct from the christmas
      // variant (order_index 'b0').
      expect(active?.rowId).not.toBe(christmasVariantId)
    })

    test('resolvePage with variantId returns the draft variant content', async () => {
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
        { slugPath: 'e2e-resolve', variantId: christmasVariantId },
      )
      expect(result.errors).toBeUndefined()
      const node = result.data?.resolvePage
      const resolved = (
        node?.__typename === 'PageNode' ? node.resolvedDocument : undefined
      ) as { root: Array<{ props: { title: string } }> } | undefined
      expect(resolved?.root?.[0]?.props?.title).toBe('CHRISTMAS-DRAFT')
    })
  })
})

describe('draft content columns stay un-exposed via GraphQL', () => {
  const DRAFT_COLUMN_FIELDS = [
    'data',
    'currentContent',
    'currentMetadata',
    'currentSymbolRefs',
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
