import type { AssetCategory } from '#gql/graphql.js'

export type { AssetCategory }

export interface AssetMimeEntry {
  category: AssetCategory
  extension: string
  /** False for types magic-byte sniffing cannot verify (content is validated by a postprocessor instead). */
  sniffable?: boolean
}

export const ASSET_MIME_TYPES = {
  'image/jpeg': { category: 'image', extension: 'jpg' },
  'image/png': { category: 'image', extension: 'png' },
  'image/webp': { category: 'image', extension: 'webp' },
  'image/avif': { category: 'image', extension: 'avif' },
  'image/gif': { category: 'image', extension: 'gif' },
  'image/svg+xml': { category: 'image', extension: 'svg', sniffable: false },
  'video/mp4': { category: 'video', extension: 'mp4' },
  'video/webm': { category: 'video', extension: 'webm' },
  'video/quicktime': { category: 'video', extension: 'mov' },
  'application/pdf': { category: 'other', extension: 'pdf' },
} as const satisfies Record<string, AssetMimeEntry>

export type AssetMimeType = keyof typeof ASSET_MIME_TYPES

export const ALLOWED_ASSET_MIME_TYPES = Object.keys(
  ASSET_MIME_TYPES,
) as AssetMimeType[]

export function isAllowedAssetMime(mime: string): mime is AssetMimeType {
  return Object.hasOwn(ASSET_MIME_TYPES, mime)
}

export function assetMimeEntry(mime: string): AssetMimeEntry | null {
  return isAllowedAssetMime(mime) ? ASSET_MIME_TYPES[mime] : null
}

export function assetCategoryForMime(mime: string): AssetCategory | null {
  return assetMimeEntry(mime)?.category ?? null
}

export function assetExtensionForMime(mime: string): string | null {
  return assetMimeEntry(mime)?.extension ?? null
}
