import { beforeAll, describe, expect, test, vi } from 'vitest'

import { config } from '#config.js'
import { graphql } from '#gql/gql.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import { objectDeletionQueued } from '../helpers/storage.js'
import {
  createTestUser,
  errorCode,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  setup,
} from '../helpers/utils.js'

const head = vi.fn()

vi.mock('#lib/storage/index.js', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('#lib/storage/index.js')>()
  return {
    ...original,
    isStorageConfigured: () => true,
    getStorage: () => ({
      presignUpload: async () => ({
        url: 'http://storage.invalid/put',
        method: 'PUT' as const,
        headers: { 'content-type': 'image/png' },
        expiresAt: new Date(Date.now() + 900_000),
      }),
      head,
    }),
  }
})

setup()

const CreateUploadForLimits = graphql(`
  mutation CreateUploadForLimits($input: CreateAssetUploadInput!) {
    createAssetUpload(input: $input) {
      asset {
        rowId
      }
    }
  }
`)

const FinalizeUploadForLimits = graphql(`
  mutation FinalizeUploadForLimits($assetId: UUID!) {
    finalizeAssetUpload(assetId: $assetId) {
      asset {
        rowId
        state
      }
    }
  }
`)

describe('finalizeAssetUpload size enforcement (stubbed storage)', () => {
  let authHeaders: Headers

  beforeAll(async () => {
    const user = await createTestUser('assets-limits@test.com')
    const { headers } = await loginTestUser(user.id)
    authHeaders = headers
  })

  test('oversized actual bytes fail the asset, enqueue cleanup and surface ASSET_TOO_LARGE', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateUploadForLimits,
      authHeaders,
      {
        input: {
          parentId: null,
          slug: 'oversized',
          filename: 'oversized.png',
          contentType: 'image/png',
          sizeBytes: '1000',
        },
      },
    )
    expect(created.errors).toBeUndefined()
    const assetId = created.data!.createAssetUpload!.asset!.rowId

    head.mockResolvedValueOnce({
      size: config.ASSET_MAX_BYTES_IMAGE + 1,
      contentType: 'image/png',
      etag: '"oversized"',
    })

    const finalized = await runAuthenticatedGraphQLQuery(
      FinalizeUploadForLimits,
      authHeaders,
      { assetId },
    )
    expect(errorCode(finalized.errors)).toBe('ASSET_TOO_LARGE')

    await using owner = await openOwnerClient()
    const { rows } = await owner.client.query<{
      state: string
      error_reason: string | null
      upload_rows: string
    }>(
      `select a.state, a.error_reason,
         (select count(*) from app_private.asset_upload u where u.asset_id = a.id) as upload_rows
       from app_public.asset a where a.id = $1`,
      [assetId],
    )
    expect(rows[0]).toMatchObject({
      state: 'failed',
      error_reason: 'too_large',
      upload_rows: '0',
    })

    expect(await objectDeletionQueued(`delete-asset-object:${assetId}`)).toBe(
      true,
    )

    const again = await runAuthenticatedGraphQLQuery(
      FinalizeUploadForLimits,
      authHeaders,
      { assetId },
    )
    expect(errorCode(again.errors)).toBe('ASSET_UPLOAD_STATE')
  })

  test('bytes beyond the declared size fail the asset', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateUploadForLimits,
      authHeaders,
      {
        input: {
          parentId: null,
          slug: 'beyond-declared',
          filename: 'beyond.png',
          contentType: 'image/png',
          sizeBytes: '1000',
        },
      },
    )
    const assetId = created.data!.createAssetUpload!.asset!.rowId

    head.mockResolvedValueOnce({
      size: 1001,
      contentType: 'image/png',
      etag: '"beyond"',
    })
    const finalized = await runAuthenticatedGraphQLQuery(
      FinalizeUploadForLimits,
      authHeaders,
      { assetId },
    )
    expect(errorCode(finalized.errors)).toBe('ASSET_TOO_LARGE')
  })

  test('a missing or empty object keeps the upload pending', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateUploadForLimits,
      authHeaders,
      {
        input: {
          parentId: null,
          slug: 'missing-bytes',
          filename: 'missing.png',
          contentType: 'image/png',
          sizeBytes: '1000',
        },
      },
    )
    const assetId = created.data!.createAssetUpload!.asset!.rowId

    head.mockResolvedValueOnce(null)
    const finalized = await runAuthenticatedGraphQLQuery(
      FinalizeUploadForLimits,
      authHeaders,
      { assetId },
    )
    expect(errorCode(finalized.errors)).toBe('ASSET_UPLOAD_STATE')

    await using owner = await openOwnerClient()
    const { rows } = await owner.client.query<{ state: string }>(
      `select state from app_public.asset where id = $1`,
      [assetId],
    )
    expect(rows[0]?.state).toBe('pending')
  })
})
