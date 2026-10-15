import type { Task } from 'graphile-worker'

import sharp from 'sharp'

import {
  getClassifier,
  isPermanentClassificationError,
} from '#lib/assets/classification/index.js'
import { finalizedObject, getStorage } from '#lib/storage/index.js'

interface ClassifiableAssetRow {
  storage_key: string
  etag: string | null
  size_bytes: string | null
}

const CLASSIFIER_MAX_EDGE = 1568

export const classifyAsset: Task<'classifyAsset'> = async (
  { assetId },
  helpers,
) => {
  const { rows } = await helpers.query<ClassifiableAssetRow>(
    `select storage_key, etag, size_bytes from app_public.asset
     where id = $1 and state = 'ready' and classification_status = 'pending'`,
    [assetId],
  )
  const asset = rows[0]
  if (!asset) {
    helpers.logger.info(
      `classifyAsset: ${assetId} is not awaiting classification, skipping`,
    )
    return
  }

  const classifier = getClassifier()
  if (!classifier) {
    await helpers.query(
      `select app_private.set_asset_classification($1, null, null, null, null, 'skipped')`,
      [assetId],
    )
    return
  }

  try {
    const bytes = await getStorage().getBytes(
      asset.storage_key,
      finalizedObject(asset),
    )
    const downscaled = await sharp(bytes)
      .rotate()
      .resize(CLASSIFIER_MAX_EDGE, CLASSIFIER_MAX_EDGE, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: 80 })
      .toBuffer()

    const result = await classifier.classifyImage({
      data: downscaled,
      mediaType: 'image/jpeg',
    })
    await helpers.query(
      `select app_private.set_asset_classification($1, $2, $3, $4, $5, 'completed')`,
      [assetId, result.alt, result.tags, classifier.provider, classifier.model],
    )
  } catch (error) {
    const lastAttempt = helpers.job.attempts >= helpers.job.max_attempts
    if (isPermanentClassificationError(error) || lastAttempt) {
      await helpers.query(
        `select app_private.set_asset_classification($1, null, null, $2, $3, 'failed')`,
        [assetId, classifier.provider, classifier.model],
      )
      helpers.logger.warn(
        `classifyAsset: ${assetId} classification failed: ${String(error)}`,
      )
      return
    }
    throw error
  }
}
