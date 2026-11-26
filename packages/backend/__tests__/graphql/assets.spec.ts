import { maxBytesByMimeType } from '@rblocks/core/cms/assets'
import { beforeAll, describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { graphql } from '#gql/gql.js'
import { processAsset } from '#worker/tasks/process-asset.js'

import {
  becomeUser,
  openOwnerClient,
  withRootDb,
} from '../helpers/pg-session.js'
import {
  ensureTestBucket,
  fixtureBytes,
  seedAssetRow,
  seedUploadedAsset,
} from '../helpers/storage.js'
import {
  createTestUser,
  errorCode,
  firstAssetNode,
  loginTestUser,
  runAnonymousGraphQLQuery,
  runAuthenticatedGraphQLQuery,
  runGraphQLQuery,
} from '../helpers/utils.js'
import { setup } from '../helpers/utils.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

setup()

const CreateAssetUploadMutation = graphql(`
  mutation CreateAssetUpload($input: CreateAssetUploadInput!) {
    createAssetUpload(input: $input) {
      asset {
        rowId
        state
        contentType
        originalFilename
        sizeBytes
      }
      method
      url
      headers
      expiresAt
    }
  }
`)

const CreateAssetMultipartUploadMutation = graphql(`
  mutation CreateAssetMultipartUpload($input: CreateAssetUploadInput!) {
    createAssetMultipartUpload(input: $input) {
      asset {
        rowId
        state
      }
      uploadId
      key
    }
  }
`)

const SignAssetPartMutation = graphql(`
  mutation SignAssetPart(
    $assetId: UUID!
    $uploadId: String!
    $partNumber: Int!
  ) {
    signAssetPart(
      assetId: $assetId
      uploadId: $uploadId
      partNumber: $partNumber
    ) {
      url
    }
  }
`)

const AssetUploadPartsQuery = graphql(`
  query AssetUploadParts($assetId: UUID!, $uploadId: String!) {
    assetUploadParts(assetId: $assetId, uploadId: $uploadId) {
      partNumber
      size
      etag
    }
  }
`)

const CompleteAssetMultipartUploadMutation = graphql(`
  mutation CompleteAssetMultipartUpload(
    $assetId: UUID!
    $uploadId: String!
    $parts: [AssetUploadPartInput!]!
  ) {
    completeAssetMultipartUpload(
      assetId: $assetId
      uploadId: $uploadId
      parts: $parts
    ) {
      asset {
        rowId
        state
      }
    }
  }
`)

const AbortAssetUploadMutation = graphql(`
  mutation AbortAssetUpload($assetId: UUID!) {
    abortAssetUpload(assetId: $assetId) {
      asset {
        rowId
        state
      }
    }
  }
`)

const FinalizeAssetUploadMutation = graphql(`
  mutation FinalizeAssetUpload($assetId: UUID!) {
    finalizeAssetUpload(assetId: $assetId) {
      asset {
        rowId
        state
        sizeBytes
        etag
        errorReason
      }
    }
  }
`)

const AssetQuery = graphql(`
  query AssetById($rowId: UUID!) {
    assets(condition: { rowId: $rowId }) {
      nodes {
        rowId
        state
        category
        contentType
        altText
        tags
        customMetadata
        deletedAt
        ... on ImageAsset {
          thumbhash
        }
        ... on VideoAsset {
          durationSeconds
        }
        ... on FileAsset {
          sha256
        }
      }
    }
  }
`)

const AssetUploadConfigQuery = graphql(`
  query AssetUploadConfig {
    assetUploadConfig {
      acceptedTypes {
        mimeType
        maxBytes
      }
    }
  }
`)

const AssetWatermarkConfigQuery = graphql(`
  query AssetWatermarkConfig {
    assetWatermarkConfig {
      enabled
      position
      positions
    }
  }
`)

const UpdateAssetMetadataMutation = graphql(`
  mutation UpdateAssetMetadata(
    $assetId: UUID!
    $altText: String
    $tags: [String]
    $customMetadata: JSON
    $caption: String
    $watermark: Boolean
    $watermarkPosition: AssetAnchor
  ) {
    updateAssetMetadata(
      input: {
        pAssetId: $assetId
        pAltText: $altText
        pTags: $tags
        pCustomMetadata: $customMetadata
        pCaption: $caption
        pWatermark: $watermark
        pWatermarkPosition: $watermarkPosition
      }
    ) {
      result {
        rowId
        altText
        tags
        customMetadata
        caption
        watermark
        watermarkPosition
      }
    }
  }
`)

const RetryAssetProcessingMutation = graphql(`
  mutation RetryAssetProcessing($assetId: UUID!) {
    retryAssetProcessing(assetId: $assetId) {
      asset {
        rowId
        state
        errorReason
      }
    }
  }
`)

const FetchAssetSubtreeQuery = graphql(`
  query FetchAssetSubtree {
    fetchAssetSubtree {
      nodes {
        ... on AssetFolder {
          rowId
          slug
          nodeType
        }
        ... on AssetNode {
          rowId
          slug
          nodeType
          assetId
        }
      }
    }
  }
`)

const CreateAssetReplacementUploadMutation = graphql(`
  mutation CreateAssetReplacementUpload(
    $input: CreateAssetReplacementUploadInput!
  ) {
    createAssetReplacementUpload(input: $input) {
      asset {
        rowId
        state
        replacesAssetId
      }
      url
      headers
    }
  }
`)

const CreateAssetReplacementMultipartUploadMutation = graphql(`
  mutation CreateAssetReplacementMultipartUpload(
    $input: CreateAssetReplacementUploadInput!
  ) {
    createAssetReplacementMultipartUpload(input: $input) {
      asset {
        rowId
        replacesAssetId
      }
      uploadId
    }
  }
`)

const AssetVersionsQuery = graphql(`
  query AssetVersions($assetId: UUID!) {
    assets(condition: { rowId: $assetId }) {
      nodes {
        rowId
        contentType
        originalFilename
        downloadUrl
        replacementUpload {
          rowId
        }
        versions {
          nodes {
            rowId
            version
            originalFilename
            replacedAt
            downloadUrl
            thumbnailUrl
            uploadedByUser {
              rowId
            }
          }
        }
      }
    }
  }
`)

const RestoreAssetVersionMutation = graphql(`
  mutation RestoreAssetVersion($versionId: UUID!) {
    restoreAssetVersion(input: { pVersionId: $versionId }) {
      result {
        rowId
        contentType
        originalFilename
      }
    }
  }
`)

function uploadInput(slug: string, overrides: Record<string, unknown> = {}) {
  return {
    parentId: null,
    slug,
    name: null,
    filename: `${slug}.png`,
    contentType: 'image/png',
    sizeBytes: '203',
    orderIndex: 'a0',
    ...overrides,
  }
}

async function putBytes(
  url: string,
  headers: Record<string, string>,
  bytes: Uint8Array,
) {
  return fetch(url, { method: 'PUT', headers, body: new Uint8Array(bytes) })
}

describe('asset upload GraphQL API', () => {
  let authHeaders: Headers

  beforeAll(async () => {
    await ensureTestBucket()
    const user = await createTestUser('assets-user@test.com')
    const { headers } = await loginTestUser(user.id)
    authHeaders = headers
  })

  test('assetUploadConfig exposes whitelist and caps', async () => {
    const result = await runAnonymousGraphQLQuery(AssetUploadConfigQuery)
    expect(result.errors).toBeUndefined()
    const maxBytes = maxBytesByMimeType(
      result.data?.assetUploadConfig.acceptedTypes ?? [],
    )
    expect(maxBytes.get('image/png')).toBe(config.ASSET_MAX_BYTES_IMAGE)
    expect(maxBytes.get('image/svg+xml')).toBe(config.ASSET_MAX_BYTES_SVG)
    expect(maxBytes.has('application/zip')).toBe(false)
  })

  test('assetWatermarkConfig exposes the switch and the positions', async () => {
    const result = await runAnonymousGraphQLQuery(AssetWatermarkConfigQuery)
    expect(result.errors).toBeUndefined()
    expect(result.data?.assetWatermarkConfig).toEqual({
      enabled: true,
      position: 'ne',
      positions: ['nw', 'ne', 'se', 'sw'],
    })
  })

  test('storage_key is not exposed on the Asset type', async () => {
    const result = await runGraphQLQuery({
      query: `query { assets { nodes { storageKey } } }`,
      headers: authHeaders,
    })
    expect(result.errors).toBeDefined()
    expect(JSON.stringify(result.errors)).toContain('storageKey')
  })

  test('rejects anonymous upload requests', async () => {
    const result = await runAnonymousGraphQLQuery(CreateAssetUploadMutation, {
      input: uploadInput('anon-upload'),
    })
    expect(result.errors).toBeDefined()
  })

  test('rejects forbidden mime types and oversized declarations', async () => {
    const badMime = await runAuthenticatedGraphQLQuery(
      CreateAssetUploadMutation,
      authHeaders,
      { input: uploadInput('bad-mime', { contentType: 'application/zip' }) },
    )
    expect(errorCode(badMime.errors)).toBe('ASSET_MIME_FORBIDDEN')

    const tooLarge = await runAuthenticatedGraphQLQuery(
      CreateAssetUploadMutation,
      authHeaders,
      { input: uploadInput('too-large', { sizeBytes: String(1024 ** 4) }) },
    )
    expect(errorCode(tooLarge.errors)).toBe('ASSET_TOO_LARGE')

    const oversizeSvg = await runAuthenticatedGraphQLQuery(
      CreateAssetUploadMutation,
      authHeaders,
      {
        input: uploadInput('oversize-svg', {
          filename: 'oversize.svg',
          contentType: 'image/svg+xml',
          sizeBytes: String(3 * 1024 * 1024),
        }),
      },
    )
    expect(errorCode(oversizeSvg.errors)).toBe('ASSET_TOO_LARGE')
  })

  test('svg uploads are presigned as octet-stream until sanitized', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateAssetUploadMutation,
      authHeaders,
      {
        input: uploadInput('svg-presign', {
          filename: 'icon.svg',
          contentType: 'image/svg+xml',
          sizeBytes: '512',
        }),
      },
    )
    expect(created.errors).toBeUndefined()
    const headers = created.data?.createAssetUpload?.headers as Record<
      string,
      string
    >
    expect(headers['content-type']).toBe('application/octet-stream')
    expect(created.data?.createAssetUpload?.asset?.contentType).toBe(
      'image/svg+xml',
    )
  })

  test('single upload happy path: presign, PUT, finalize, process job enqueued', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateAssetUploadMutation,
      authHeaders,
      { input: uploadInput('happy-path') },
    )
    expect(created.errors).toBeUndefined()
    const payload = created.data?.createAssetUpload
    expect(payload?.asset?.state).toBe('pending')
    expect(payload?.method).toBe('PUT')

    const assetId = payload!.asset!.rowId
    const bytes = await fixtureBytes('tiny.png')
    const response = await putBytes(
      payload!.url,
      payload!.headers as Record<string, string>,
      new Uint8Array(bytes),
    )
    expect(response.ok).toBe(true)

    const finalized = await runAuthenticatedGraphQLQuery(
      FinalizeAssetUploadMutation,
      authHeaders,
      { assetId },
    )
    expect(finalized.errors).toBeUndefined()
    expect(finalized.data?.finalizeAssetUpload?.asset).toMatchObject({
      rowId: assetId,
      state: 'uploaded',
      sizeBytes: String(bytes.length),
    })

    await using owner = await openOwnerClient()
    const { rows } = await owner.client.query(
      `select 1 from graphile_worker.jobs
       where task_identifier = 'processAsset' and key = $1`,
      [`process-asset:${assetId}`],
    )
    expect(rows).toHaveLength(1)

    const again = await runAuthenticatedGraphQLQuery(
      FinalizeAssetUploadMutation,
      authHeaders,
      { assetId },
    )
    expect(again.errors).toBeUndefined()
    expect(again.data?.finalizeAssetUpload?.asset?.state).toBe('uploaded')

    const tree = await runAuthenticatedGraphQLQuery(
      FetchAssetSubtreeQuery,
      authHeaders,
    )
    const node = tree.data?.fetchAssetSubtree?.nodes.find(
      (entry) =>
        entry != null && 'assetId' in entry && entry.assetId === assetId,
    )
    expect(node).toBeDefined()
  })

  test('finalize without an uploaded object keeps the asset pending', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateAssetUploadMutation,
      authHeaders,
      { input: uploadInput('never-uploaded') },
    )
    const assetId = created.data!.createAssetUpload!.asset!.rowId

    const finalized = await runAuthenticatedGraphQLQuery(
      FinalizeAssetUploadMutation,
      authHeaders,
      { assetId },
    )
    expect(errorCode(finalized.errors)).toBe('ASSET_UPLOAD_STATE')

    const asset = await runAuthenticatedGraphQLQuery(AssetQuery, authHeaders, {
      rowId: assetId,
    })
    expect(asset.data?.assets?.nodes[0]?.state).toBe('pending')
  })

  test('multipart lifecycle: create, sign, put, list, complete, finalize', async () => {
    const part = new Uint8Array(await fixtureBytes('tiny.mp4'))
    const created = await runAuthenticatedGraphQLQuery(
      CreateAssetMultipartUploadMutation,
      authHeaders,
      {
        input: uploadInput('multipart-happy', {
          filename: 'multipart.mp4',
          contentType: 'video/mp4',
          sizeBytes: String(part.length),
        }),
      },
    )
    expect(created.errors).toBeUndefined()
    const assetId = created.data!.createAssetMultipartUpload!.asset!.rowId
    const uploadId = created.data!.createAssetMultipartUpload!.uploadId
    expect(created.data?.createAssetMultipartUpload?.key).toBe(assetId)

    const signed = await runAuthenticatedGraphQLQuery(
      SignAssetPartMutation,
      authHeaders,
      { assetId, uploadId, partNumber: 1 },
    )
    expect(signed.errors).toBeUndefined()

    const response = await putBytes(signed.data!.signAssetPart!.url, {}, part)
    expect(response.ok).toBe(true)
    const etag = response.headers.get('etag')!

    const parts = await runAuthenticatedGraphQLQuery(
      AssetUploadPartsQuery,
      authHeaders,
      { assetId, uploadId },
    )
    expect(parts.errors).toBeUndefined()
    expect(parts.data?.assetUploadParts).toHaveLength(1)
    expect(parts.data?.assetUploadParts[0]?.partNumber).toBe(1)

    const completed = await runAuthenticatedGraphQLQuery(
      CompleteAssetMultipartUploadMutation,
      authHeaders,
      { assetId, uploadId, parts: [{ partNumber: 1, etag }] },
    )
    expect(completed.errors).toBeUndefined()

    const finalized = await runAuthenticatedGraphQLQuery(
      FinalizeAssetUploadMutation,
      authHeaders,
      { assetId },
    )
    expect(finalized.errors).toBeUndefined()
    expect(finalized.data?.finalizeAssetUpload?.asset?.state).toBe('uploaded')
  })

  test('completing parts that miss the declared size expires the upload', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateAssetMultipartUploadMutation,
      authHeaders,
      {
        input: uploadInput('multipart-short', {
          filename: 'short.mp4',
          contentType: 'video/mp4',
          sizeBytes: String(5 * 1024 * 1024),
        }),
      },
    )
    const assetId = created.data!.createAssetMultipartUpload!.asset!.rowId
    const uploadId = created.data!.createAssetMultipartUpload!.uploadId
    const signed = await runAuthenticatedGraphQLQuery(
      SignAssetPartMutation,
      authHeaders,
      { assetId, uploadId, partNumber: 1 },
    )
    const part = new Uint8Array(await fixtureBytes('tiny.mp4'))
    const response = await putBytes(signed.data!.signAssetPart!.url, {}, part)
    const etag = response.headers.get('etag')!

    const completed = await runAuthenticatedGraphQLQuery(
      CompleteAssetMultipartUploadMutation,
      authHeaders,
      { assetId, uploadId, parts: [{ partNumber: 1, etag }] },
    )
    expect(errorCode(completed.errors)).toBe('ASSET_UPLOAD_STATE')

    const asset = await runAuthenticatedGraphQLQuery(AssetQuery, authHeaders, {
      rowId: assetId,
    })
    expect(asset.data?.assets?.nodes[0]?.state).toBe('expired')
  })

  test('abort expires the pending upload and blocks further part signing', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateAssetMultipartUploadMutation,
      authHeaders,
      {
        input: uploadInput('multipart-aborted', {
          filename: 'aborted.mp4',
          contentType: 'video/mp4',
          sizeBytes: String(5 * 1024 * 1024),
        }),
      },
    )
    const assetId = created.data!.createAssetMultipartUpload!.asset!.rowId
    const uploadId = created.data!.createAssetMultipartUpload!.uploadId

    const aborted = await runAuthenticatedGraphQLQuery(
      AbortAssetUploadMutation,
      authHeaders,
      { assetId },
    )
    expect(aborted.errors).toBeUndefined()
    expect(aborted.data?.abortAssetUpload?.asset?.state).toBe('expired')

    const signed = await runAuthenticatedGraphQLQuery(
      SignAssetPartMutation,
      authHeaders,
      { assetId, uploadId, partNumber: 2 },
    )
    expect(errorCode(signed.errors)).toBe('ASSET_UPLOAD_STATE')

    const asset = await runAuthenticatedGraphQLQuery(AssetQuery, authHeaders, {
      rowId: assetId,
    })
    expect(asset.data?.assets?.nodes[0]?.state).toBe('expired')
    expect(asset.data?.assets?.nodes[0]?.deletedAt).not.toBeNull()
  })

  test('updateAsset edits user metadata and classification never clobbers it', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateAssetUploadMutation,
      authHeaders,
      { input: uploadInput('user-metadata') },
    )
    const assetId = created.data!.createAssetUpload!.asset!.rowId

    const updated = await runAuthenticatedGraphQLQuery(
      UpdateAssetMetadataMutation,
      authHeaders,
      {
        assetId,
        altText: 'A hand-written alt text',
        tags: ['manual'],
        customMetadata: { credit: 'Jane Doe' },
        caption: 'Dusk over the bay',
        watermark: true,
        watermarkPosition: 'se',
      },
    )
    expect(updated.errors).toBeUndefined()
    expect(updated.data?.updateAssetMetadata?.result).toMatchObject({
      altText: 'A hand-written alt text',
      tags: ['manual'],
      customMetadata: { credit: 'Jane Doe' },
      caption: 'Dusk over the bay',
      watermark: true,
      watermarkPosition: 'se',
    })

    await using owner = await openOwnerClient()
    await owner.client.query(
      `select app_private.set_asset_classification($1, $2, $3, 'anthropic', 'test-model', 'completed')`,
      [assetId, 'Machine alt text', ['machine']],
    )

    const asset = await runAuthenticatedGraphQLQuery(AssetQuery, authHeaders, {
      rowId: assetId,
    })
    expect(asset.data?.assets?.nodes[0]?.altText).toBe(
      'A hand-written alt text',
    )
    expect(asset.data?.assets?.nodes[0]?.tags).toEqual(['manual'])
  })

  test('rejects part signing with a mismatched upload id', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateAssetMultipartUploadMutation,
      authHeaders,
      {
        input: uploadInput('multipart-mismatch', {
          filename: 'mismatch.mp4',
          contentType: 'video/mp4',
          sizeBytes: String(5 * 1024 * 1024),
        }),
      },
    )
    const assetId = created.data!.createAssetMultipartUpload!.asset!.rowId

    const signed = await runAuthenticatedGraphQLQuery(
      SignAssetPartMutation,
      authHeaders,
      { assetId, uploadId: 'bogus-upload-id', partNumber: 1 },
    )
    expect(errorCode(signed.errors)).toBe('ASSET_UPLOAD_STATE')
  })

  test('finalize after abort reports the terminal state', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateAssetUploadMutation,
      authHeaders,
      { input: uploadInput('finalize-after-abort') },
    )
    const assetId = created.data!.createAssetUpload!.asset!.rowId

    await runAuthenticatedGraphQLQuery(AbortAssetUploadMutation, authHeaders, {
      assetId,
    })

    const finalized = await runAuthenticatedGraphQLQuery(
      FinalizeAssetUploadMutation,
      authHeaders,
      { assetId },
    )
    expect(errorCode(finalized.errors)).toBe('ASSET_UPLOAD_STATE')
  })

  test('retryAssetProcessing re-enqueues processing errors but refuses deleted bytes', async () => {
    const retryableId = crypto.randomUUID()
    const futileId = crypto.randomUUID()
    {
      await using owner = await openOwnerClient()
      await seedAssetRow(owner.client, {
        id: retryableId,
        state: 'failed',
        storageKey: `test/${retryableId}.png`,
        contentType: 'image/png',
        sizeBytes: 100,
        errorReason: 'processing_error',
      })
      await seedAssetRow(owner.client, {
        id: futileId,
        state: 'failed',
        storageKey: `test/${futileId}.png`,
        contentType: 'image/png',
        sizeBytes: 100,
        errorReason: 'mime_mismatch',
      })
    }

    const retried = await runAuthenticatedGraphQLQuery(
      RetryAssetProcessingMutation,
      authHeaders,
      { assetId: retryableId },
    )
    expect(retried.errors).toBeUndefined()
    expect(retried.data?.retryAssetProcessing?.asset).toMatchObject({
      state: 'uploaded',
      errorReason: null,
    })

    await using owner = await openOwnerClient()
    const { rows } = await owner.client.query(
      `select 1 from graphile_worker.jobs
       where task_identifier = 'processAsset' and key = $1`,
      [`process-asset:${retryableId}`],
    )
    expect(rows).toHaveLength(1)

    const futile = await runAuthenticatedGraphQLQuery(
      RetryAssetProcessingMutation,
      authHeaders,
      { assetId: futileId },
    )
    expect(errorCode(futile.errors)).toBe('ASSET_UPLOAD_STATE')
  })

  test('asset rows are invisible and immutable without asset permissions', async () => {
    const assetId = crypto.randomUUID()
    {
      await using owner = await openOwnerClient()
      await seedAssetRow(owner.client, {
        id: assetId,
        state: 'ready',
        storageKey: `test/${assetId}.png`,
        contentType: 'image/png',
        sizeBytes: 100,
      })
    }

    await withRootDb(async (client) => {
      await becomeUser(client, 'asset-rls-user')
      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read content_write', true)`,
      )
      const selected = await client.query(
        `select id from app_public.asset where id = $1`,
        [assetId],
      )
      expect(selected.rows).toHaveLength(0)

      const updated = await client.query(
        `update app_public.asset set alt_text = 'hijacked' where id = $1`,
        [assetId],
      )
      expect(updated.rowCount).toBe(0)
    })
  })

  test('pending uploads are capped per user', async () => {
    const user = await createTestUser('assets-cap@test.com')
    const { headers } = await loginTestUser(user.id)

    const results: (string | undefined)[] = []
    for (let i = 0; i < 21; i += 1) {
      // oxlint-disable-next-line no-await-in-loop
      const result = await runAuthenticatedGraphQLQuery(
        CreateAssetUploadMutation,
        headers,
        { input: uploadInput(`cap-${i}`) },
      )
      results.push(errorCode(result.errors))
    }
    expect(results.slice(0, 20).every((code) => code == null)).toBe(true)
    expect(results[20]).toBe('ASSET_PENDING_LIMIT')
  })

  describe('replacing the file of an asset', () => {
    let userId: string
    let headers: Headers

    beforeAll(async () => {
      const user = await createTestUser('assets-replace@test.com')
      userId = user.id
      headers = (await loginTestUser(user.id)).headers
    })

    const seedReadyImage = () =>
      seedUploadedAsset('tiny.png', 'image/png', 'png', 'ready')

    function replacementInput(assetId: string, bytes: Uint8Array) {
      return {
        assetId,
        filename: 'new.jpg',
        contentType: 'image/jpeg',
        sizeBytes: String(bytes.length),
      }
    }

    test('lifecycle: presign, PUT, finalize, process, then versions and restore', async () => {
      const assetId = await seedReadyImage()
      const bytes = await fixtureBytes('tiny.jpg')
      const input = replacementInput(assetId, bytes)

      const created = await runAuthenticatedGraphQLQuery(
        CreateAssetReplacementUploadMutation,
        headers,
        { input },
      )
      expect(created.errors).toBeUndefined()
      const payload = created.data!.createAssetReplacementUpload!
      expect(payload.asset).toMatchObject({
        state: 'pending',
        replacesAssetId: assetId,
      })
      const uploadId = payload.asset!.rowId

      const second = await runAuthenticatedGraphQLQuery(
        CreateAssetReplacementMultipartUploadMutation,
        headers,
        { input },
      )
      expect(errorCode(second.errors)).toBe('ASSET_REPLACE_IN_FLIGHT')
      const uploading = await runAuthenticatedGraphQLQuery(
        AssetVersionsQuery,
        headers,
        { assetId },
      )
      expect(firstAssetNode(uploading).replacementUpload?.rowId).toBe(uploadId)

      const put = await putBytes(
        payload.url,
        payload.headers as Record<string, string>,
        bytes,
      )
      expect(put.ok).toBe(true)
      const finalized = await runAuthenticatedGraphQLQuery(
        FinalizeAssetUploadMutation,
        headers,
        { assetId: uploadId },
      )
      expect(finalized.data?.finalizeAssetUpload?.asset?.state).toBe('uploaded')
      await processAsset({ assetId: uploadId }, buildPoolHelpers(getDbPool()))

      const repeated = await runAuthenticatedGraphQLQuery(
        FinalizeAssetUploadMutation,
        headers,
        { assetId: uploadId },
      )
      expect(repeated.data?.finalizeAssetUpload?.asset?.rowId).toBe(assetId)

      const replaced = await runAuthenticatedGraphQLQuery(
        AssetVersionsQuery,
        headers,
        { assetId },
      )
      const asset = firstAssetNode(replaced)
      expect(asset.replacementUpload).toBeNull()
      expect(asset).toMatchObject({
        contentType: 'image/jpeg',
        originalFilename: 'new.jpg',
      })
      expect(asset.downloadUrl).toMatch(
        new RegExp(`/api/assets/${assetId}/download\\?v=[0-9a-f-]+$`, 'u'),
      )
      const [first, current] = asset.versions.nodes.toSorted(
        (a, b) => a!.version - b!.version,
      )
      expect(first).toMatchObject({
        version: 1,
        originalFilename: `fixture-${assetId}`,
        replacedAt: expect.any(String),
        uploadedByUser: null,
      })
      expect(first!.downloadUrl).toMatch(
        new RegExp(
          `/api/assets/${assetId}/versions/${first!.rowId}/download$`,
          'u',
        ),
      )
      expect(first!.thumbnailUrl).toContain('/rs:fit:')
      expect(current).toMatchObject({
        version: 2,
        originalFilename: 'new.jpg',
        replacedAt: null,
        uploadedByUser: { rowId: userId },
      })

      const restored = await runAuthenticatedGraphQLQuery(
        RestoreAssetVersionMutation,
        headers,
        { versionId: first!.rowId },
      )
      expect(restored.errors).toBeUndefined()
      expect(restored.data?.restoreAssetVersion?.result).toMatchObject({
        rowId: assetId,
        contentType: 'image/png',
        originalFilename: `fixture-${assetId}`,
      })
    })

    test('multipart replacement registers an upload for the asset', async () => {
      const assetId = await seedReadyImage()
      const created = await runAuthenticatedGraphQLQuery(
        CreateAssetReplacementMultipartUploadMutation,
        headers,
        { input: replacementInput(assetId, await fixtureBytes('tiny.jpg')) },
      )
      expect(created.errors).toBeUndefined()
      const payload = created.data!.createAssetReplacementMultipartUpload!
      expect(payload.asset?.replacesAssetId).toBe(assetId)
      expect(payload.uploadId).toBeTruthy()
    })

    test('a file of another kind is refused', async () => {
      const assetId = await seedReadyImage()
      const result = await runAuthenticatedGraphQLQuery(
        CreateAssetReplacementUploadMutation,
        headers,
        {
          input: {
            assetId,
            filename: 'clip.mp4',
            contentType: 'video/mp4',
            sizeBytes: '1000',
          },
        },
      )
      expect(errorCode(result.errors)).toBe('ASSET_REPLACE_KIND')
    })
  })
})
