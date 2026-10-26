import { config } from '#config.js'

import type { StorageAdapter, StorageConfig } from './types.js'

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

export function createStorageAdapter(settings: StorageConfig): StorageAdapter {
  return new S3StorageAdapter(settings)
}

export function isStorageConfigured(): boolean {
  return Boolean(
    config.S3_ENDPOINT &&
    config.S3_BUCKET &&
    config.S3_ACCESS_KEY_ID &&
    config.S3_SECRET_ACCESS_KEY,
  )
}

export function storageConfig(): StorageConfig {
  if (!isStorageConfigured()) {
    throw new Error(
      'Object storage is not configured (S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY are required)',
    )
  }
  return {
    endpoint: config.S3_ENDPOINT!,
    region: config.S3_REGION,
    bucket: config.S3_BUCKET!,
    accessKeyId: config.S3_ACCESS_KEY_ID!,
    secretAccessKey: config.S3_SECRET_ACCESS_KEY!,
    forcePathStyle: config.S3_FORCE_PATH_STYLE,
    publicUrl: config.S3_PUBLIC_URL,
    uploadUrlTtlSeconds: config.ASSET_UPLOAD_URL_TTL_SECONDS,
    downloadUrlTtlSeconds: config.ASSET_DOWNLOAD_URL_TTL_SECONDS,
  }
}

export function getStorage(): StorageAdapter {
  adapter ??= createStorageAdapter(storageConfig())
  return adapter
}
