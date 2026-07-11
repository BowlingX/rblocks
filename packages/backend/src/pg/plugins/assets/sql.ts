import type { PgClient } from 'postgraphile/@dataplan/pg'

import type { AssetCategory, AssetErrorReason } from '#gql-types.js'

export interface AssetRow {
  id: string
  state: string
  storage_key: string
  content_type: string
}

export interface AssetDeliveryRow {
  id: string
  category: AssetCategory
  state: string
  content_type: string
  storage_key: string
  width: number | null
  height: number | null
  thumbhash: string | null
  alt_text: string | null
  custom_metadata: unknown
}

export interface AssetPreviewRow {
  id: string
  name: string | null
  category: AssetCategory
  state: string
  content_type: string | null
  width: number | null
  height: number | null
  thumbhash: string | null
  alt_text: string | null
  custom_metadata: unknown
}

export async function assetDeliveryRows(
  client: PgClient,
  ids: readonly string[],
): Promise<readonly AssetDeliveryRow[]> {
  if (ids.length === 0) return []
  const { rows } = await client.query<AssetDeliveryRow>({
    text: `select id, category, state, content_type, storage_key,
                  width, height, thumbhash, alt_text, custom_metadata
           from app_private.asset_delivery($1::uuid[])`,
    values: [ids],
  })
  return rows
}

export async function assetPreviewRows(
  client: PgClient,
  ids: readonly string[],
): Promise<readonly AssetPreviewRow[]> {
  if (ids.length === 0) return []
  const { rows } = await client.query<AssetPreviewRow>({
    text: `select id, name, category, state, content_type, width, height,
                  thumbhash, alt_text, custom_metadata
           from app_private.asset_previews($1::uuid[])`,
    values: [ids],
  })
  return rows
}

export interface AssetUploadInfo {
  storage_key: string
  state: string
  content_type: string
  multipart_upload_id: string | null
  declared_size_bytes: string | null
}

export interface BeginAssetUploadParams {
  parentId: string | null
  slug: string
  name: string | null
  filename: string
  contentType: string
  category: string
  extension: string
  sizeBytes: number
  orderIndex: string
  ttlSeconds: number
  maxPending: number
}

export async function beginAssetUpload(
  client: PgClient,
  params: BeginAssetUploadParams,
): Promise<AssetRow> {
  const { rows } = await client.query<AssetRow>({
    text: `select id, state, storage_key, content_type
           from app_private.begin_asset_upload($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    values: [
      params.parentId,
      params.slug,
      params.name,
      params.filename,
      params.contentType,
      params.category,
      params.extension,
      params.sizeBytes,
      params.orderIndex,
      params.ttlSeconds,
      params.maxPending,
    ],
  })
  return rows[0]!
}

export async function getAssetUploadInfo(
  client: PgClient,
  assetId: string,
): Promise<AssetUploadInfo | null> {
  const { rows } = await client.query<AssetUploadInfo>({
    text: `select storage_key, state, content_type, multipart_upload_id, declared_size_bytes
           from app_private.get_asset_upload_info($1)`,
    values: [assetId],
  })
  return rows[0] ?? null
}

export async function setAssetMultipartId(
  client: PgClient,
  assetId: string,
  uploadId: string,
): Promise<void> {
  await client.query({
    text: `select app_private.set_asset_multipart_id($1, $2)`,
    values: [assetId, uploadId],
  })
}

export async function markAssetUploaded(
  client: PgClient,
  assetId: string,
  sizeBytes: number | null,
  etag: string | null,
): Promise<AssetRow> {
  const { rows } = await client.query<AssetRow>({
    text: `select id, state, storage_key, content_type
           from app_private.mark_asset_uploaded($1, $2, $3)`,
    values: [assetId, sizeBytes, etag],
  })
  return rows[0]!
}

export async function failAssetUpload(
  client: PgClient,
  assetId: string,
  reason: AssetErrorReason,
  deleteObject: boolean,
): Promise<AssetRow> {
  const { rows } = await client.query<AssetRow>({
    text: `select id, state, storage_key, content_type
           from app_private.fail_asset_upload($1, $2, $3)`,
    values: [assetId, reason, deleteObject],
  })
  return rows[0]!
}

export async function expireAssetUpload(
  client: PgClient,
  assetId: string,
): Promise<AssetRow | null> {
  const { rows } = await client.query<AssetRow>({
    text: `select id, state, storage_key, content_type
           from app_private.expire_asset_upload($1) as asset
           where asset.id is not null`,
    values: [assetId],
  })
  return rows[0] ?? null
}

export async function retryAssetProcessing(
  client: PgClient,
  assetId: string,
): Promise<AssetRow> {
  const { rows } = await client.query<AssetRow>({
    text: `select id, state, storage_key, content_type
           from app_private.retry_asset_processing($1)`,
    values: [assetId],
  })
  return rows[0]!
}
