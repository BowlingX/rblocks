import {
  type AssetMimeEntry,
  type AssetMimeType,
  ASSET_MIME_TYPES,
  assetMimeEntry,
} from '@rblocks/core/cms/assets'

import type { AssetCategory } from '#gql-types.js'

import { config } from '#config.js'

const MAX_BYTES_BY_CATEGORY: Record<AssetCategory, number> = {
  image: config.ASSET_MAX_BYTES_IMAGE,
  video: config.ASSET_MAX_BYTES_VIDEO,
  other: config.ASSET_MAX_BYTES_OTHER,
}

const MAX_BYTES_BY_MIME: Record<string, number> = {
  'image/svg+xml': config.ASSET_MAX_BYTES_SVG,
}

const acceptedMimeTypes: ReadonlySet<string> = new Set(
  config.ASSET_ACCEPTED_MIME_TYPES,
)

export function isAcceptedAssetMime(mime: string): mime is AssetMimeType {
  return acceptedMimeTypes.has(mime)
}

function maxBytesFor(mime: string, { category }: AssetMimeEntry) {
  return MAX_BYTES_BY_MIME[mime] ?? MAX_BYTES_BY_CATEGORY[category]
}

export function maxBytesForMime(mime: string) {
  const entry = assetMimeEntry(mime)
  return entry ? maxBytesFor(mime, entry) : null
}

export const ACCEPTED_ASSET_TYPES = config.ASSET_ACCEPTED_MIME_TYPES.map(
  (mimeType) => ({
    mimeType,
    maxBytes: maxBytesFor(mimeType, ASSET_MIME_TYPES[mimeType]),
  }),
)

// Non-sniffable types are stored as octet-stream until the sanitizing
// postprocessor rewrites them: their real content type at rest implies
// the bytes were sanitized.
export function storageUploadContentType(mime: string): string {
  return assetMimeEntry(mime)?.sniffable === false
    ? 'application/octet-stream'
    : mime
}
