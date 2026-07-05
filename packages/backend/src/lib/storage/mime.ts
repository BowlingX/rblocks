import { assetCategoryForMime, assetMimeEntry } from '@rblocks/core/cms/assets'

import type { AssetCategory } from '#gql-types.js'

import { config } from '../../config.js'

const MAX_BYTES_BY_CATEGORY: Record<AssetCategory, number> = {
  image: config.ASSET_MAX_BYTES_IMAGE,
  video: config.ASSET_MAX_BYTES_VIDEO,
  other: config.ASSET_MAX_BYTES_OTHER,
}

const MAX_BYTES_BY_MIME: Record<string, number> = {
  'image/svg+xml': config.ASSET_MAX_BYTES_SVG,
}

export function maxBytesForCategory(category: AssetCategory): number {
  return MAX_BYTES_BY_CATEGORY[category]
}

export function maxBytesForMime(mime: string): number | null {
  const override = MAX_BYTES_BY_MIME[mime]
  if (override != null) return override
  const category = assetCategoryForMime(mime)
  return category ? MAX_BYTES_BY_CATEGORY[category] : null
}

// Non-sniffable types are stored as octet-stream until the sanitizing
// postprocessor rewrites them: their real content type at rest implies
// the bytes were sanitized.
export function storageUploadContentType(mime: string): string {
  return assetMimeEntry(mime)?.sniffable === false
    ? 'application/octet-stream'
    : mime
}
