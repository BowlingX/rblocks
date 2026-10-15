import { config } from '#config.js'

import type { ExpectedObject, StorageAdapter, StorageConfig } from './types.js'

import { S3StorageAdapter } from './s3.js'

export type {
  MultipartPart,
  PresignedRequest,
  StorageAdapter,
  StorageConfig,
  StorageObjectStat,
} from './types.js'
export {
  ACCEPTED_ASSET_TYPES,
  isAcceptedAssetMime,
  maxBytesForMime,
  storageUploadContentType,
} from './mime.js'
export { S3StorageAdapter } from './s3.js'

let adapter: StorageAdapter | undefined

/** The object a finalized asset row recorded; reads refuse anything swapped in since. */
export function finalizedObject(row: {
  etag: string | null
  size_bytes: string | null
}): ExpectedObject {
  return {
    etag: row.etag,
    maxBytes:
      row.size_bytes === null
        ? Number.POSITIVE_INFINITY
        : Number(row.size_bytes),
  }
}

export function createStorageAdapter(
  storageConfig: StorageConfig,
): StorageAdapter {
  return new S3StorageAdapter(storageConfig)
}

export function isStorageConfigured(): boolean {
  return Boolean(
    config.S3_ENDPOINT &&
    config.S3_BUCKET &&
    config.S3_ACCESS_KEY_ID &&
    config.S3_SECRET_ACCESS_KEY,
  )
}

export function getStorage(): StorageAdapter {
  if (!isStorageConfigured()) {
    throw new Error(
      'Object storage is not configured (S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY are required)',
    )
  }
  adapter ??= createStorageAdapter({
    endpoint: config.S3_ENDPOINT!,
    region: config.S3_REGION,
    bucket: config.S3_BUCKET!,
    accessKeyId: config.S3_ACCESS_KEY_ID!,
    secretAccessKey: config.S3_SECRET_ACCESS_KEY!,
    forcePathStyle: config.S3_FORCE_PATH_STYLE,
    publicUrl: config.S3_PUBLIC_URL,
    uploadUrlTtlSeconds: config.ASSET_UPLOAD_URL_TTL_SECONDS,
    downloadUrlTtlSeconds: config.ASSET_DOWNLOAD_URL_TTL_SECONDS,
  })
  return adapter
}
