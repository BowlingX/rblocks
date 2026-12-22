import type { JobHelpers, Task } from 'graphile-worker'

import { assetCategoryForMime, assetMimeEntry } from '@rblocks/core/cms/assets'
import { fileTypeFromBuffer } from 'file-type'

import { config } from '#config.js'
import { getClassifier } from '#lib/assets/classification/index.js'
import { extractFileMetadata } from '#lib/assets/metadata/file.js'
import { extractImageMetadata } from '#lib/assets/metadata/image.js'
import { createTempFileFromStream } from '#lib/assets/metadata/temp-file.js'
import { extractVideoMetadata } from '#lib/assets/metadata/video.js'
import { zipContainerMime } from '#lib/assets/zip-entries.js'
import { getStorage, isAcceptedAssetMime } from '#lib/storage/index.js'

interface AssetProcessingRow {
  storage_key: string
  content_type: string
  etag: string | null
  created_by: string | null
}

const SNIFF_BYTES = 4096

async function detectMime(bytes: Uint8Array) {
  const detected = (await fileTypeFromBuffer(bytes.subarray(0, SNIFF_BYTES)))
    ?.mime
  return detected === 'application/zip'
    ? (zipContainerMime(bytes) ?? detected)
    : detected
}

async function sniffContentType(bytes: Uint8Array, declaredMime: string) {
  const detected = await detectMime(bytes)
  if (!detected || !isAcceptedAssetMime(detected)) return null
  return assetCategoryForMime(detected) === assetCategoryForMime(declaredMime)
    ? detected
    : null
}

async function processVideoContent(
  asset: AssetProcessingRow,
  extension: string,
) {
  const head = await getStorage().getRangeBytes(
    asset.storage_key,
    0,
    SNIFF_BYTES - 1,
  )
  const contentType = await sniffContentType(head, asset.content_type)
  if (!contentType) return { rejected: 'mime_mismatch' as const }
  const object = await getStorage().getObjectStream(asset.storage_key, {
    ifMatch: asset.etag,
  })
  if (!object) {
    throw new Error(`asset object disappeared: ${asset.storage_key}`)
  }
  await using tempFile = await createTempFileFromStream(object.body, extension)
  return {
    metadata: await extractVideoMetadata(tempFile.path),
    contentType,
  }
}

async function processContent(asset: AssetProcessingRow) {
  const declaredMime = asset.content_type
  const category = assetCategoryForMime(declaredMime) ?? 'other'
  const extension = asset.storage_key.split('.').at(-1) ?? 'bin'

  if (category === 'video') {
    return processVideoContent(asset, extension)
  }

  const bytes = await getStorage().getBytes(asset.storage_key, asset.etag)
  let contentType = declaredMime
  // Non-sniffable types (svg) skip magic-byte detection; the metadata
  // extraction itself rejects content sharp cannot parse as the type.
  if (assetMimeEntry(declaredMime)?.sniffable !== false) {
    const detected = await sniffContentType(bytes, declaredMime)
    if (!detected) return { rejected: 'mime_mismatch' as const }
    contentType = detected
  }

  const metadata =
    category === 'other'
      ? await extractFileMetadata(bytes, extension)
      : await extractImageMetadata(bytes, extension)
  if (!metadata) return { rejected: 'too_large' as const }
  return { metadata, contentType }
}

/** Paid classification stops for the day once the uploader or the deployment spent its share. */
async function withinClassificationBudget(
  helpers: JobHelpers,
  uploader: string | null,
) {
  const { rows } = await helpers.query<{ allowed: boolean }>(
    `select count(*) filter (where created_by is not distinct from $1) < $2
            and count(*) < $3 as allowed
       from app_public.asset
      where created_at > now() - interval '1 day'
        and state = 'ready'
        and classification_status <> 'skipped'`,
    [
      uploader,
      config.ASSET_CLASSIFICATION_DAILY_LIMIT_PER_USER,
      config.ASSET_CLASSIFICATION_DAILY_LIMIT,
    ],
  )
  return rows[0]!.allowed
}

async function claimAsset(helpers: JobHelpers, assetId: string) {
  const { rows: claimed } = await helpers.query<{ started: boolean }>(
    `select app_private.start_asset_processing($1) as started`,
    [assetId],
  )
  if (!claimed[0]?.started) {
    helpers.logger.info(`processAsset: ${assetId} is not processable, skipping`)
    return
  }
  const { rows } = await helpers.query<AssetProcessingRow>(
    `select storage_key, content_type, etag, created_by from app_public.asset
     where id = $1 and state = 'processing'`,
    [assetId],
  )
  return rows[0]
}

export const processAsset: Task<'processAsset'> = async (
  { assetId },
  helpers,
) => {
  const asset = await claimAsset(helpers, assetId)
  if (!asset) return

  try {
    const content = await processContent(asset)
    if ('rejected' in content) {
      await helpers.query(
        `select app_private.fail_asset_upload_internal($1, $2, true)`,
        [assetId, content.rejected],
      )
      helpers.logger.warn(
        `processAsset: ${assetId} rejected as ${content.rejected} (declared ${asset.content_type})`,
      )
      return
    }

    const { metadata, contentType } = content
    const classify =
      metadata.kind === 'image' &&
      getClassifier() != null &&
      (await withinClassificationBudget(helpers, asset.created_by))
    const { rows: finished } = await helpers.query<{ id: string | null }>(
      `select id from app_private.finish_asset_processing($1, $2, $3, $4, $5, $6, $7, $8, $9) as asset
       where asset.id is not null`,
      [
        assetId,
        contentType,
        metadata.kind === 'other' ? null : metadata.width,
        metadata.kind === 'other' ? null : metadata.height,
        metadata.kind === 'video' ? metadata.durationSeconds : null,
        metadata.exif,
        metadata.kind === 'image' ? metadata.thumbhash : null,
        metadata.kind === 'video' ? null : metadata.sha256,
        classify,
      ],
    )
    if (!finished[0]) {
      helpers.logger.info(
        `processAsset: ${assetId} left processing before completion, skipping`,
      )
    }
  } catch (error) {
    if (helpers.job.attempts >= helpers.job.max_attempts) {
      await helpers.query(
        `select app_private.fail_asset_upload_internal($1, 'processing_error', false)`,
        [assetId],
      )
      helpers.logger.error(
        `processAsset: ${assetId} failed permanently: ${String(error)}`,
      )
    }
    throw error
  }
}
