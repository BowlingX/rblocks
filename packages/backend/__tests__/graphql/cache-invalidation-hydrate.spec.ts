import type { PoolClient } from 'pg'

import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { graphql } from '#gql/gql.js'
import { permissionsForRole } from '#lib/permissions.js'
import { applyPublish } from '#worker/tasks/apply-publish.js'

import {
  createDocumentWithContent,
  primeDefaultVariantCache,
} from '../helpers/tree.js'
import {
  becomeOwner,
  openTestClient,
  runGraphQLQuery,
  serviceBearerHeaders,
  setup,
} from '../helpers/utils.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

setup()

const TEST_USER_ID = 'cache-inv-hydrate-user'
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

const cleanup: { table: string; id: string }[] = []
function track(table: string, id: string) {
  cleanup.push({ table, id })
}

async function asPublisher(client: PoolClient) {
  await client.query(
    `select set_config('role', $1, false),
            set_config('jwt.claims.user_id', $2, false),
            set_config('jwt.claims.role', 'publisher', false),
            set_config('jwt.claims.permissions', $3, false)`,
    [
      config.DB_ROLE_USER,
      TEST_USER_ID,
      permissionsForRole('publisher').join(' '),
    ],
  )
}

async function variantIdFor(
  client: PoolClient,
  documentId: string,
): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    `select app_private.baseline_variant_id($1) as id`,
    [documentId],
  )
  return rows[0]!.id
}

async function submitAndApply(
  client: PoolClient,
  pool: ReturnType<typeof getDbPool>,
): Promise<string> {
  const {
    rows: [draft],
  } = await client.query<{ id: string }>(
    `select * from app_public.current_draft_publish()`,
  )
  const publishId = draft!.id
  track('publish', publishId)
  await client.query(`select app_public.submit_publish($1, null)`, [publishId])
  await applyPublish({ publishId }, buildPoolHelpers(pool))
  return publishId
}

async function seedPublishedPage(
  client: PoolClient,
  pool: ReturnType<typeof getDbPool>,
  slug: string,
): Promise<{ documentId: string; variantId: string; publishId: string }> {
  const documentId = await createDocumentWithContent(client, 'content')
  track('document', documentId)
  await primeDefaultVariantCache(client, documentId, { hash: `hash-${slug}` })
  const treeRowId = (
    await client.query<{ id: string }>(
      `select id from app_public.add_tree_node(null, $1, $2, 'a0', $3, null, 'document')`,
      [slug, documentId, slug],
    )
  ).rows[0]!.id
  track('document_tree', treeRowId)
  await client.query(`select app_public.queue_publish_content($1)`, [
    documentId,
  ])
  const publishId = await submitAndApply(client, pool)
  const variantId = await variantIdFor(client, documentId)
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
  return submitAndApply(client, pool)
}

let publishedVariantId: string
let publishedPublishId: string
let unpublishedVariantId: string
let unpublishPublishId: string
let headers: Record<string, string>

beforeAll(async () => {
  headers = await serviceBearerHeaders()
  const pool = getDbPool()
  await pool.query(
    `insert into app_auth."user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
     values ($1, $2, $3, true, 'publisher', now(), now())
     on conflict (id) do update set role = 'publisher'`,
    [TEST_USER_ID, 'Cache Inv User', `${TEST_USER_ID}@test.com`],
  )

  await using handle = await openTestClient()
  const { client } = handle
  await asPublisher(client)

  const published = await seedPublishedPage(client, pool, SLUG_PUBLISHED)
  publishedVariantId = published.variantId
  publishedPublishId = published.publishId

  const toUnpublish = await seedPublishedPage(client, pool, SLUG_UNPUBLISHED)
  unpublishedVariantId = toUnpublish.variantId
  unpublishPublishId = await unpublishPage(client, pool, toUnpublish.variantId)
})

afterAll(async () => {
  await using handle = await openTestClient()
  const { client } = handle
  await becomeOwner(client)
  for (const { table, id } of [...cleanup].reverse()) {
    await client.query(`delete from app_public.${table} where id = $1`, [id])
  }
  await client.query(`delete from app_auth."user" where id = $1`, [
    TEST_USER_ID,
  ])
})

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
