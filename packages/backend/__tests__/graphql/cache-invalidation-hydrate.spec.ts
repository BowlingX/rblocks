import type { PoolClient } from 'pg'

import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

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

const SLUG_PUBLISHED = 'cache-inv-published'
const SLUG_UNPUBLISHED = 'cache-inv-unpublished'

const HydratePublishTestQuery = graphql(`
  query HydratePublishTest($publishId: UUID!) {
    publish(rowId: $publishId) {
      rowId
      status
      publishOperations(condition: { status: applied }) {
        nodes {
          __typename
          ... on PublishOperationPublishContent {
            targetId
            affectedSlugPaths
            affectedSymbolId
          }
          ... on PublishOperationUnpublish {
            targetId
            affectedSlugPaths
            affectedSymbolId
          }
        }
      }
    }
  }
`)

const ctx = createPublishTestContext('cache-inv-hydrate-user')

async function seedPublishedPage(
  client: PoolClient,
  pool: ReturnType<typeof getDbPool>,
  slug: string,
): Promise<{ documentId: string; variantId: string; publishId: string }> {
  const documentId = await createDocumentWithContent(client, 'content')
  ctx.track('document', documentId)
  await primeDefaultVariantCache(client, documentId, { hash: `hash-${slug}` })
  const treeRowId = (
    await client.query<{ id: string }>(
      `select id from app_public.add_tree_node(null, $1, $2, 'a0', $3, null, 'document')`,
      [slug, documentId, slug],
    )
  ).rows[0]!.id
  ctx.track('document_tree', treeRowId)
  await client.query(`select app_public.queue_publish_content($1)`, [
    documentId,
  ])
  const publishId = await ctx.submitAndApply(client, pool)
  const variantId = await baselineVariantId(client, documentId)
  return { documentId, variantId, publishId }
}

async function unpublishPage(
  client: PoolClient,
  pool: ReturnType<typeof getDbPool>,
  variantId: string,
): Promise<string> {
  await client.query(`select app_public.queue_variant_unpublish($1)`, [
    variantId,
  ])
  return ctx.submitAndApply(client, pool)
}

let publishedVariantId: string
let publishedPublishId: string
let unpublishedVariantId: string
let unpublishPublishId: string
let headers: Record<string, string>

beforeAll(async () => {
  headers = await serviceBearerHeaders()
  const pool = getDbPool()
  await ctx.withPublisherSession(pool, async (client) => {
    const published = await seedPublishedPage(client, pool, SLUG_PUBLISHED)
    publishedVariantId = published.variantId
    publishedPublishId = published.publishId

    const toUnpublish = await seedPublishedPage(client, pool, SLUG_UNPUBLISHED)
    unpublishedVariantId = toUnpublish.variantId
    unpublishPublishId = await unpublishPage(
      client,
      pool,
      toUnpublish.variantId,
    )
  })
})

afterAll(() => ctx.dispose())

async function appliedOps(publishId: string) {
  const result = await runGraphQLQuery({
    query: HydratePublishTestQuery,
    variables: { publishId },
    headers,
  })
  expect(result.errors).toBeUndefined()
  return result.data?.publish?.publishOperations.nodes ?? []
}

describe('HydratePublish under the published-only cache-invalidation token', () => {
  test('publish_content op resolves its variant + slug (control)', async () => {
    const op = (await appliedOps(publishedPublishId)).find(
      (
        n,
      ): n is Extract<
        typeof n,
        { __typename: 'PublishOperationPublishContent' }
      > => n?.__typename === 'PublishOperationPublishContent',
    )
    expect(op?.targetId).toBe(publishedVariantId)
    expect(op?.affectedSlugPaths).toContain(SLUG_PUBLISHED)
  })

  test('unpublish op resolves its variant + slug after the variant goes draft', async () => {
    const op = (await appliedOps(unpublishPublishId)).find(
      (
        n,
      ): n is Extract<typeof n, { __typename: 'PublishOperationUnpublish' }> =>
        n?.__typename === 'PublishOperationUnpublish',
    )
    expect(op?.targetId).toBe(unpublishedVariantId)
    expect(op?.affectedSlugPaths).toContain(SLUG_UNPUBLISHED)
  })
})
