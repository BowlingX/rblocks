import type { PoolClient } from 'pg'

import { CreateBucketCommand, S3Client } from '@aws-sdk/client-s3'
import { assetCategoryForMime } from '@rblocks/core/cms/assets'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'

import { config } from '#config.js'
import { getStorage } from '#lib/storage/index.js'

import { openOwnerClient, withOwner } from './pg-session.js'

let bucketReady = false

/** Whether a `deleteAssetObjects` job with this key is queued. */
export async function objectDeletionQueued(jobKey: string) {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query(
    `select 1 from graphile_worker.jobs
     where task_identifier = 'deleteAssetObjects' and key = $1`,
    [jobKey],
  )
  return rows.length === 1
}

export async function ensureTestBucket(): Promise<void> {
  if (bucketReady) return
  const client = new S3Client({
    endpoint: config.S3_ENDPOINT,
    region: config.S3_REGION,
    forcePathStyle: config.S3_FORCE_PATH_STYLE,
    credentials: {
      accessKeyId: config.S3_ACCESS_KEY_ID!,
      secretAccessKey: config.S3_SECRET_ACCESS_KEY!,
    },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  })
  try {
    await client.send(new CreateBucketCommand({ Bucket: config.S3_BUCKET }))
  } catch (error) {
    const name = (error as { name?: string }).name
    if (name !== 'BucketAlreadyOwnedByYou' && name !== 'BucketAlreadyExists') {
      throw error
    }
  } finally {
    client.destroy()
  }
  bucketReady = true
}

export function fixtureBytes(name: string): Promise<Buffer> {
  return readFile(new URL(`../fixtures/assets/${name}`, import.meta.url))
}

export async function uploadFixture(
  key: string,
  fixture: string,
  contentType: string,
): Promise<Buffer> {
  await ensureTestBucket()
  const bytes = await fixtureBytes(fixture)
  const presigned = await getStorage().presignUpload(
    key,
    contentType,
    bytes.length,
  )
  const response = await fetch(presigned.url, {
    method: 'PUT',
    headers: presigned.headers,
    body: new Uint8Array(bytes),
  })
  if (!response.ok) {
    throw new Error(`Fixture upload failed with status ${response.status}`)
  }
  return bytes
}

export async function seedAssetRow(
  client: PoolClient,
  params: {
    id: string
    state: string
    storageKey: string
    contentType: string
    sizeBytes?: number | null
    etag?: string | null
    deletedAt?: string | null
    updatedAt?: string | null
    createdBy?: string | null
    errorReason?: string | null
    exif?: unknown
    watermark?: boolean
    watermarkPosition?: string | null
  },
): Promise<void> {
  await client.query(
    `insert into app_public.asset
       (id, state, storage_key, content_type, category, original_filename, size_bytes, etag, deleted_at, updated_at, created_by, updated_by, error_reason, exif, watermark, watermark_position)
     values ($1, $2::app_public.asset_state, $3, $4, $5::app_public.asset_category, $6, $7, $8, $9, coalesce($10::timestamptz, now()), $11, $11, $12, $13::jsonb, $14, $15::app_public.asset_anchor)`,
    [
      params.id,
      params.state,
      params.storageKey,
      params.contentType,
      assetCategoryForMime(params.contentType) ?? 'image',
      `fixture-${params.id}`,
      params.sizeBytes ?? null,
      params.etag ?? null,
      params.deletedAt ?? null,
      params.updatedAt ?? null,
      params.createdBy ?? null,
      params.errorReason ?? null,
      params.exif === undefined ? null : JSON.stringify(params.exif),
      params.watermark ?? false,
      params.watermarkPosition ?? null,
    ],
  )
}

/** A PNG asset row inserted as the owner; returns its id. */
export async function seedImageAsset(client: PoolClient, state = 'ready') {
  const id = randomUUID()
  await withOwner(client, () =>
    seedAssetRow(client, {
      id,
      state,
      storageKey: `test/${id}`,
      contentType: 'image/png',
      sizeBytes: 100,
    }),
  )
  return id
}
