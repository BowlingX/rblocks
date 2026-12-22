import { SCOPE_BY_PERMISSION } from '@rblocks/core/auth-actions'
import { createHmac, randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { graphql } from '#gql/gql.js'

import {
  bearerHeaders,
  createTestOAuthClient,
  fetchClientCredentialsToken,
} from '../helpers/oauth.js'
import { openOwnerClient } from '../helpers/pg-session.js'
import { seedAssetRow } from '../helpers/storage.js'
import {
  createTestUser,
  getTestApp,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  runGraphQLQuery,
  setup,
} from '../helpers/utils.js'

setup()

const AssetDeliveryBatchQuery = graphql(`
  query AssetDeliveryBatch(
    $requests: [AssetDeliveryRequest!]!
    $image: ImageDeliveryInput
  ) {
    assetDelivery(requests: $requests, image: $image) {
      id
      kind
      mimeType
      width
      height
      thumbhash
      src
      sources {
        width
        url
      }
      downloadUrl
      altText
      customMetadata
      transform
    }
  }
`)

const AssetPreviewsBatchQuery = graphql(`
  query AssetPreviewsBatch($ids: [UUID!]!) {
    assetPreviews(ids: $ids) {
      __typename
      rowId
      category
      state
      contentType
      altText
      customMetadata
      ... on ImageAsset {
        width
        height
        thumbhash
      }
    }
  }
`)

function signedDeliveryUrl(
  storageKey: string,
  width: number,
  transform = '',
): string {
  const source = Buffer.from(`s3://${config.S3_BUCKET}/${storageKey}`).toString(
    'base64url',
  )
  const segments = [transform, `w:${width}`, 'f:webp'].filter(Boolean)
  const path = `/${segments.join('/')}/${source}`
  const signature = createHmac(
    'sha256',
    Buffer.from(config.IMGPROXY_KEY!, 'hex'),
  )
    .update(Buffer.from(config.IMGPROXY_SALT!, 'hex'))
    .update(path)
    .digest('base64url')
  return `${config.IMGPROXY_URL!.replace(/\/+$/u, '')}/${signature}${path}`
}

async function setImageMetadata(
  id: string,
  meta: {
    width: number
    height: number
    thumbhash: string
    altText: string
    customMetadata: Record<string, unknown>
  },
): Promise<void> {
  await using owner = await openOwnerClient()
  await owner.client.query(
    `update app_public.asset
       set width = $2, height = $3, thumbhash = $4, alt_text = $5, custom_metadata = $6::jsonb
     where id = $1`,
    [
      id,
      meta.width,
      meta.height,
      meta.thumbhash,
      meta.altText,
      JSON.stringify(meta.customMetadata),
    ],
  )
}

describe('asset delivery + previews batch queries', () => {
  let authHeaders: Headers
  const imageId = randomUUID()
  const imageKey = `test/${imageId}.png`
  const fileId = randomUUID()
  const pendingId = randomUUID()
  const deletedId = randomUUID()
  const customMetadata = { copyright: 'ACME', credit: 'Jane Doe' }

  beforeAll(async () => {
    const user = await createTestUser('asset-resolve@test.com')
    const { headers } = await loginTestUser(user.id)
    authHeaders = headers

    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id: imageId,
      state: 'ready',
      storageKey: imageKey,
      contentType: 'image/png',
      sizeBytes: 100,
    })
    await seedAssetRow(owner.client, {
      id: fileId,
      state: 'ready',
      storageKey: `test/${fileId}.pdf`,
      contentType: 'application/pdf',
      sizeBytes: 100,
    })
    await seedAssetRow(owner.client, {
      id: pendingId,
      state: 'pending',
      storageKey: `test/${pendingId}.png`,
      contentType: 'image/png',
    })
    await seedAssetRow(owner.client, {
      id: deletedId,
      state: 'ready',
      storageKey: `test/${deletedId}.png`,
      contentType: 'image/png',
      sizeBytes: 100,
      deletedAt: new Date().toISOString(),
    })

    await setImageMetadata(imageId, {
      width: 4032,
      height: 3024,
      thumbhash: 'abc123',
      altText: 'A ready photo',
      customMetadata,
    })
  })

  test('a published-only token is served the assets public published content places', async () => {
    const placedId = randomUUID()
    const draftId = randomUUID()
    const internalId = randomUUID()
    await using owner = await openOwnerClient()
    for (const id of [placedId, draftId, internalId]) {
      await seedAssetRow(owner.client, {
        id,
        state: 'ready',
        storageKey: `test/${id}.png`,
        contentType: 'image/png',
        sizeBytes: 100,
      })
    }
    await owner.client.query(
      `with document as (
         insert into app_public.document default values returning id
       ), variant as (
         insert into app_public.document_variant (document_id, display_name, order_index, data)
         select id, 'Default', 'a0', '' from document returning id
       )
       insert into app_public.content_ref (variant_id, kind, asset_id, in_draft, in_published)
       select variant.id, 'asset', ref.id, true, ref.published
       from variant, (values ($1::uuid, true), ($2::uuid, false)) as ref(id, published)`,
      [placedId, draftId],
    )
    await owner.client.query(
      `with collection as (
         insert into app_public.collection (name, title_field, publishable, public_read, sortable, spec)
         values ($1, 'title', false, false, false, '{}') returning id
       ), item as (
         insert into app_public.collection_item (collection_id, data)
         select id, '{}' from collection returning id
       )
       insert into app_public.content_ref (source_item_id, kind, asset_id, in_draft, in_published)
       select id, 'asset', $2, true, true from item`,
      [`internal-${internalId}`, internalId],
    )
    const client = await createTestOAuthClient({
      scopes: [SCOPE_BY_PERMISSION.content_read_published],
    })
    const { access_token: token } = await fetchClientCredentialsToken(
      getTestApp(),
      client,
    )

    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      bearerHeaders(token),
      { requests: [placedId, draftId, internalId].map((id) => ({ id })) },
    )

    expect(result.data!.assetDelivery.map((row) => row!.id)).toEqual([placedId])
  })

  test('ready images resolve to signed responsive sources gated on requested widths', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      authHeaders,
      { requests: [{ id: imageId }], image: { widths: [400, 800] } },
    )
    expect(result.errors).toBeUndefined()
    const rows = result.data!.assetDelivery
    expect(rows).toHaveLength(1)
    const row = rows[0]!
    expect(row.kind).toBe('image')
    expect(row.mimeType).toBe('image/png')
    expect(row.width).toBe(4032)
    expect(row.height).toBe(3024)
    expect(row.thumbhash).toBe('abc123')
    expect(row.altText).toBe('A ready photo')
    expect(row.customMetadata).toEqual(customMetadata)
    expect(row.sources.map((s) => s!.width)).toEqual([400, 800])
    expect(row.sources[0]!.url).toBe(signedDeliveryUrl(imageKey, 400))
    expect(row.sources[1]!.url).toBe(signedDeliveryUrl(imageKey, 800))
    expect(row.src).toBe(signedDeliveryUrl(imageKey, 800))
    expect(row.downloadUrl).toContain(`/api/assets/${imageId}/download`)
  })

  test('refuses more widths than one call signs', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      authHeaders,
      {
        requests: [{ id: imageId }],
        image: { widths: Array.from({ length: 17 }, (_, i) => 100 + i) },
      },
    )
    expect(result.errors).toBeDefined()
  })

  test('caps the renditions one operation signs across aliases', async () => {
    const requests = () =>
      Array.from({ length: 500 }, () => ({ id: randomUUID() }))
    const result = await runGraphQLQuery({
      query: `query ($a: [AssetDeliveryRequest!]!, $b: [AssetDeliveryRequest!]!, $c: [AssetDeliveryRequest!]!, $image: ImageDeliveryInput) {
        a: assetDelivery(requests: $a, image: $image) { id }
        b: assetDelivery(requests: $b, image: $image) { id }
        c: assetDelivery(requests: $c, image: $image) { id }
      }`,
      variables: {
        a: requests(),
        b: requests(),
        c: requests(),
        image: { widths: Array.from({ length: 16 }, (_, i) => 100 + i) },
      },
      headers: authHeaders,
    })
    expect(result.errors).toBeDefined()
  })

  test('raw imgproxy transform options are threaded into every rendition', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      authHeaders,
      {
        requests: [{ id: imageId }],
        image: { widths: [400], transform: 'rs:fill:0:300/q:70' },
      },
    )
    expect(result.errors).toBeUndefined()
    const row = result.data!.assetDelivery[0]!
    expect(row.sources[0]!.url).toBe(
      signedDeliveryUrl(imageKey, 400, 'rs:fill:0:300/q:70'),
    )
  })

  test('a width in the transform is replaced by the rendition width, not duplicated', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      authHeaders,
      {
        requests: [{ id: imageId }],
        image: { widths: [400], transform: 'w:200' },
      },
    )
    expect(result.errors).toBeUndefined()
    const row = result.data!.assetDelivery[0]!
    expect(row.sources[0]!.url).toBe(signedDeliveryUrl(imageKey, 400))
  })

  test('transform options outside the allowlist fail the request', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      authHeaders,
      { requests: [{ id: imageId }], image: { transform: 'raw:1' } },
    )
    expect(result.errors).toBeDefined()
  })

  test('non-image and pending assets get null src and empty sources', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      authHeaders,
      { requests: [{ id: fileId }, { id: pendingId }] },
    )
    expect(result.errors).toBeUndefined()
    const byId = new Map(result.data!.assetDelivery.map((r) => [r!.id, r!]))

    const file = byId.get(fileId)!
    expect(file.kind).toBe('other')
    expect(file.src).toBeNull()
    expect(file.sources).toEqual([])
    expect(file.downloadUrl).toContain(`/api/assets/${fileId}/download`)

    const pending = byId.get(pendingId)!
    expect(pending.src).toBeNull()
    expect(pending.sources).toEqual([])
    expect(pending.downloadUrl).toBeNull()
  })

  test('an unedited request produces the pre-change URL, byte for byte', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      authHeaders,
      { requests: [{ id: imageId }], image: { widths: [400] } },
    )
    expect(result.errors).toBeUndefined()
    const row = result.data!.assetDelivery[0]!
    expect(row.sources[0]!.url).toBe(signedDeliveryUrl(imageKey, 400))
    expect(row.transform).toBeNull()
  })

  test('one asset with two edits yields two rows with distinct renditions', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      authHeaders,
      {
        requests: [
          { id: imageId, transform: 'c:0.5:0:fp:0.25:0.5' },
          { id: imageId, transform: 'rot:90' },
          { id: imageId },
        ],
        image: { widths: [400] },
      },
    )
    expect(result.errors).toBeUndefined()
    const rows = result.data!.assetDelivery
    expect(rows).toHaveLength(3)
    expect(rows.map((r) => r!.transform)).toEqual([
      'c:0.5:0:fp:0.25:0.5',
      'rot:90',
      null,
    ])
    expect(rows[0]!.sources[0]!.url).toBe(
      signedDeliveryUrl(imageKey, 400, 'c:0.5:0:fp:0.25:0.5'),
    )
    expect(rows[1]!.sources[0]!.url).toBe(
      signedDeliveryUrl(imageKey, 400, 'rot:90'),
    )
    expect(new Set(rows.map((r) => r!.src)).size).toBe(3)
  })

  test('a placement moves the watermark inside the allowed positions only', async () => {
    const markedId = randomUUID()
    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id: markedId,
      state: 'ready',
      storageKey: `test/${markedId}.png`,
      contentType: 'image/png',
      sizeBytes: 100,
      watermark: true,
      watermarkPosition: 'sw',
    })

    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      authHeaders,
      {
        requests: [
          { id: markedId },
          { id: markedId, transform: 'wmp:se' },
          { id: markedId, transform: 'wmp:n' },
          { id: imageId, transform: 'wmp:se' },
        ],
      },
    )
    expect(result.errors).toBeUndefined()
    const rows = result.data!.assetDelivery
    expect(rows[1]!.src).not.toBe(rows[0]!.src)
    expect(rows[2]!.src).toBe(rows[0]!.src)
    expect(rows[3]!.src).toBe(signedDeliveryUrl(imageKey, 1920))
  })

  test('a placement switches the watermark either way', async () => {
    const markedId = randomUUID()
    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id: markedId,
      state: 'ready',
      storageKey: `test/${markedId}.png`,
      contentType: 'image/png',
      sizeBytes: 100,
      watermark: true,
    })

    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      authHeaders,
      {
        requests: [
          { id: markedId, transform: 'wmp:off' },
          { id: imageId, transform: 'wmp:on:se' },
          { id: imageId },
        ],
      },
    )
    expect(result.errors).toBeUndefined()
    const rows = result.data!.assetDelivery
    expect(rows[0]!.src).toBe(signedDeliveryUrl(`test/${markedId}.png`, 1920))
    expect(rows[1]!.src).not.toBe(rows[2]!.src)
  })

  test('the per-value edit is applied after the shared transform', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      authHeaders,
      {
        requests: [{ id: imageId, transform: 'rot:90' }],
        image: { widths: [400], transform: 'q:70' },
      },
    )
    expect(result.errors).toBeUndefined()
    expect(result.data!.assetDelivery[0]!.sources[0]!.url).toBe(
      signedDeliveryUrl(imageKey, 400, 'q:70/rot:90'),
    )
  })

  test('a duplicate request is deduped into one row', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      authHeaders,
      {
        requests: [
          { id: imageId, transform: 'rot:90' },
          { id: imageId, transform: 'rot:90' },
        ],
      },
    )
    expect(result.errors).toBeUndefined()
    expect(result.data!.assetDelivery).toHaveLength(1)
  })

  // Stored content produces these, so one corrupt value must not blank every
  // image on the page — unlike the shared transform, which is schema-level.
  test('a request whose transform is outside the allowlist is skipped, not fatal', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      authHeaders,
      {
        requests: [
          { id: imageId, transform: 'raw:1' },
          { id: imageId, transform: 'rot:90' },
        ],
      },
    )
    expect(result.errors).toBeUndefined()
    expect(result.data!.assetDelivery.map((r) => r!.transform)).toEqual([
      'rot:90',
    ])
  })

  test('deleted and unknown ids are skipped', async () => {
    const unknownId = randomUUID()
    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryBatchQuery,
      authHeaders,
      { requests: [{ id: imageId }, { id: deletedId }, { id: unknownId }] },
    )
    expect(result.errors).toBeUndefined()
    expect(result.data!.assetDelivery.map((r) => r!.id)).toEqual([imageId])
  })

  test('previews carry layout hints and mutable metadata, skipping deleted ids', async () => {
    const previews = await runAuthenticatedGraphQLQuery(
      AssetPreviewsBatchQuery,
      authHeaders,
      { ids: [imageId, deletedId] },
    )
    expect(previews.errors).toBeUndefined()
    const rows = previews.data!.assetPreviews
    expect(rows.map((r) => r!.rowId)).toEqual([imageId])

    const row = rows[0]!
    expect(row).toMatchObject({
      __typename: 'ImageAsset',
      category: 'image',
      state: 'ready',
      contentType: 'image/png',
      altText: 'A ready photo',
      width: 4032,
      height: 3024,
      thumbhash: 'abc123',
    })
    expect(row.customMetadata).toEqual(customMetadata)
  })
})
