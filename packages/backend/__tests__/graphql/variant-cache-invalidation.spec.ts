import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import { openOwnerClient, openTestClient } from '../helpers/pg-session.js'
import {
  baselineVariantId,
  createPublishTestContext,
} from '../helpers/publish.js'
import {
  createDocumentWithContent,
  primeDefaultVariantCache,
} from '../helpers/tree.js'
import {
  runGraphQLQuery,
  serviceBearerHeaders,
  setup,
} from '../helpers/utils.js'

setup()

const SLUG_PAGE = 'variant-cache-inv-page'
const SLUG_SYMBOL = 'variant-cache-inv-symbol'

const VariantAffectedTagsQuery = graphql(`
  query VariantAffectedTags($variantId: UUID!) {
    documentVariant(rowId: $variantId) {
      rowId
      affectedSlugPaths
      affectedSymbolId
    }
  }
`)

const ctx = createPublishTestContext('variant-cache-inv-user')

let pageDocumentId: string
let pageVariantId: string
let symbolDocumentId: string
let symbolVariantId: string
let draftVariantId: string
let headers: Record<string, string>

beforeAll(async () => {
  headers = await serviceBearerHeaders()
  const pool = getDbPool()
  await ctx.withPublisherSession(pool, async (client) => {
    pageDocumentId = await createDocumentWithContent(client, 'content')
    ctx.track('document', pageDocumentId)
    await primeDefaultVariantCache(client, pageDocumentId, {
      hash: `hash-${SLUG_PAGE}`,
    })
    const pageTreeId = (
      await client.query<{ id: string }>(
        `select id from app_public.add_tree_node(null, $1, $2, 'a0', $3, null, 'document')`,
        [SLUG_PAGE, pageDocumentId, SLUG_PAGE],
      )
    ).rows[0]!.id
    ctx.track('document_tree', pageTreeId)
    await client.query(`select app_public.queue_publish_content($1)`, [
      pageDocumentId,
    ])

    symbolDocumentId = await createDocumentWithContent(client, 'content')
    ctx.track('document', symbolDocumentId)
    await primeDefaultVariantCache(client, symbolDocumentId, {
      hash: `hash-${SLUG_SYMBOL}`,
    })
    const symbolTreeId = (
      await client.query<{ id: string }>(
        `select id from app_public.add_symbol_node(null, $1, 'symbol', $2, 'a0', $3)`,
        [SLUG_SYMBOL, symbolDocumentId, SLUG_SYMBOL],
      )
    ).rows[0]!.id
    ctx.track('symbol_tree', symbolTreeId)
    await client.query(`select app_public.queue_publish_content($1)`, [
      symbolDocumentId,
    ])

    await ctx.submitAndApply(client, pool)
    pageVariantId = await baselineVariantId(client, pageDocumentId)
    symbolVariantId = await baselineVariantId(client, symbolDocumentId)

    draftVariantId = (
      await client.query<{ id: string }>(
        `select id from app_public.create_document_variant($1, 'Draft variant')`,
        [pageDocumentId],
      )
    ).rows[0]!.id
  })
})

afterAll(() => ctx.dispose())

async function fetchVariant(variantId: string) {
  const result = await runGraphQLQuery({
    query: VariantAffectedTagsQuery,
    variables: { variantId },
    headers,
  })
  expect(result.errors).toBeUndefined()
  return result.data?.documentVariant ?? null
}

describe('DocumentVariant affected tags under the published-only token', () => {
  test('page variant resolves its published slug and no symbol id', async () => {
    const variant = await fetchVariant(pageVariantId)
    expect(variant?.affectedSlugPaths).toContain(SLUG_PAGE)
    expect(variant?.affectedSymbolId).toBeNull()
  })

  test('slugs come from the published tree, unaffected by a draft-only rename', async () => {
    await using handle = await openTestClient()
    const { client } = handle
    await ctx.becomePublisher(client)
    await client.query(
      `select app_public.rename_tree_node_slug(id, $1)
       from app_public.document_tree where document_id = $2`,
      [`${SLUG_PAGE}-renamed`, pageDocumentId],
    )

    const variant = await fetchVariant(pageVariantId)
    expect(variant?.affectedSlugPaths).toContain(SLUG_PAGE)
    expect(variant?.affectedSlugPaths).not.toContain(`${SLUG_PAGE}-renamed`)
  })

  test('symbol variant resolves its symbol document id and no slugs', async () => {
    const variant = await fetchVariant(symbolVariantId)
    expect(variant?.affectedSymbolId).toBe(symbolDocumentId)
    expect(variant?.affectedSlugPaths).toBeNull()
  })

  test('a live symbol whose draft was deleted still names its id', async () => {
    await using owner = await openOwnerClient()
    await owner.client.query(
      `delete from app_public.symbol_tree where document_id = $1`,
      [symbolDocumentId],
    )

    const variant = await fetchVariant(symbolVariantId)
    expect(variant?.affectedSymbolId).toBe(symbolDocumentId)
  })

  test('draft variants stay hidden behind RLS', async () => {
    const variant = await fetchVariant(draftVariantId)
    expect(variant).toBeNull()
  })
})
