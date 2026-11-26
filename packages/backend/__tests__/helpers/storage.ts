import type { PoolClient } from 'pg'

import { CreateBucketCommand } from '@aws-sdk/client-s3'
import { assetCategoryForMime } from '@rblocks/core/cms/assets'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'

import { config } from '#config.js'
import { getStorage, storageConfig } from '#lib/storage/index.js'
import { createS3Client } from '#lib/storage/s3.js'

import { becomeOwner, openOwnerClient, withOwner } from './pg-session.js'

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
  const client = createS3Client(storageConfig())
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

/** Uploads a fixture and inserts the asset row that holds it; returns the asset id. */
export async function seedUploadedAsset(
  fixture: string,
  contentType: string,
  extension: string,
  state = 'uploaded',
) {
  const id = randomUUID()
  const storageKey = `test/${id}.${extension}`
  const bytes = await uploadFixture(storageKey, fixture, contentType)
  await using owner = await openOwnerClient()
  await seedAssetRow(owner.client, {
    id,
    state,
    storageKey,
    contentType,
    sizeBytes: bytes.length,
  })
  return id
}

export const BEGIN_ASSET_REPLACEMENT = `select id from app_private.begin_asset_replacement($1, $2, $3, $4, 'bin', 200, 3600, 20)`

/** Starts the upload of a replacement image as the session user; returns the id of its upload row. */
export async function beginAssetReplacement(
  client: PoolClient,
  assetId: string,
  filename = 'new.webp',
) {
  const { rows } = await client.query<{ id: string }>(BEGIN_ASSET_REPLACEMENT, [
    assetId,
    filename,
    'image/webp',
    'image',
  ])
  return rows[0]!.id
}

/** Finalizes a pending upload, then processes it as the owner the way the worker does; the session stays the owner. Returns the id of the asset that ends up with the file. */
export async function processAssetUpload(
  client: PoolClient,
  uploadId: string,
  sizeBytes = 200,
) {
  await client.query(`select app_private.mark_asset_uploaded($1, $2, $3)`, [
    uploadId,
    sizeBytes,
    `etag-${uploadId}`,
  ])
  await becomeOwner(client)
  await client.query(`select app_private.start_asset_processing($1)`, [
    uploadId,
  ])
  const { rows } = await client.query<{ id: string }>(
    `select asset.id from app_private.finish_asset_processing(
       $1, 'image/webp', 640, 480, null, null, 'hash', 'sha', true
     ) as asset where asset.id is not null`,
    [uploadId],
  )
  return rows[0]?.id ?? null
}

/** A ledger row for one file of an asset; the file it serves now unless `replacedDaysAgo` is given. */
export async function seedAssetVersion(
  client: PoolClient,
  params: {
    assetId: string
    version: number
    storageKey: string
    sizeBytes?: number
    replacedDaysAgo?: number
  },
) {
  const { rows } = await client.query<{ id: string }>(
    `insert into app_public.asset_version
       (asset_id, version, storage_key, content_type, original_filename, size_bytes, uploaded_at, replaced_at)
     values ($1, $2, $3, 'image/png', $4, $5, now(), now() - make_interval(days => $6::int))
     returning id`,
    [
      params.assetId,
      params.version,
      params.storageKey,
      `version-${params.version}.png`,
      params.sizeBytes ?? 100,
      params.replacedDaysAgo ?? null,
    ],
  )
  return rows[0]!.id
}

export function existingAssets(client: PoolClient, assetIds: string[]) {
  return withOwner(client, async () => {
    const { rows } = await client.query<{ id: string }>(
      `select id from app_public.asset where id = any($1::uuid[])`,
      [assetIds],
    )
    return rows.map((row) => row.id)
  })
}

/** Object deletion jobs queued by this test's transaction. */
export function deletionJobs(client: PoolClient) {
  return withOwner(client, async () => {
    const { rows } = await client.query<{ count: number }>(
      `select count(*)::int as count from graphile_worker.jobs
       where task_identifier = 'deleteAssetObjects' and created_at = now()`,
    )
    return rows[0]!.count
  })
}
