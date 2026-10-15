import type { AssetCategory } from '#gql/graphql.js'

export type { AssetCategory }

export interface AssetMimeEntry {
  category: AssetCategory
  extension: string
  /** False for types magic-byte sniffing cannot verify (content is validated by a postprocessor instead). */
  sniffable?: boolean
  /** Entries identifying a zip container that magic-byte sniffing only reports as plain zip. */
  zipEntries?: readonly string[]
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
  'application/zip+dotlottie': {
    category: 'other',
    extension: 'lottie',
    zipEntries: ['manifest.json'],
  },
} as const satisfies Record<string, AssetMimeEntry>

export type AssetMimeType = keyof typeof ASSET_MIME_TYPES

export const KNOWN_ASSET_MIME_TYPES = Object.keys(
  ASSET_MIME_TYPES,
) as AssetMimeType[]

function isKnownAssetMime(mime: string): mime is AssetMimeType {
  return Object.hasOwn(ASSET_MIME_TYPES, mime)
}

export function assetMimeEntry(mime: string): AssetMimeEntry | null {
  return isKnownAssetMime(mime) ? ASSET_MIME_TYPES[mime] : null
}

function matchesMimePattern(pattern: string, mime: string) {
  return pattern.endsWith('/*')
    ? mime.startsWith(pattern.slice(0, -1))
    : pattern === mime
}

export function assetMimeTypesMatching(patterns: readonly string[]) {
  return KNOWN_ASSET_MIME_TYPES.filter((mime) =>
    patterns.some((pattern) => matchesMimePattern(pattern, mime)),
  )
}

export function maxBytesByMimeType(
  acceptedTypes: readonly { mimeType: string; maxBytes: string }[],
) {
  return new Map(
    acceptedTypes.map(
      ({ mimeType, maxBytes }) => [mimeType, Number(maxBytes)] as const,
    ),
  )
}

export function splitExtension(fileName: string): [string, string] {
  const dot = fileName.lastIndexOf('.')
  if (dot <= 0) return [fileName, '']
  return [fileName.slice(0, dot), fileName.slice(dot)]
}

const UNRESOLVED_FILE_TYPES = new Set(['', 'application/octet-stream'])

export function resolveAssetMime(type: string, fileName: string) {
  if (!UNRESOLVED_FILE_TYPES.has(type)) return type
  const extension = splitExtension(fileName)[1].toLowerCase()
  return (
    KNOWN_ASSET_MIME_TYPES.find(
      (mime) => `.${ASSET_MIME_TYPES[mime].extension}` === extension,
    ) ?? type
  )
}

export function assetCategoryForMime(mime: string): AssetCategory | null {
  return assetMimeEntry(mime)?.category ?? null
}

export function assetExtensionForMime(mime: string): string | null {
  return assetMimeEntry(mime)?.extension ?? null
}

export { anchorSchema } from './anchor-schema.js'
export { type Anchor, ANCHORS } from './anchor.js'
export {
  type AssetDeliveryConfig,
  type AssetKind,
  DEFAULT_IMAGE_DELIVERY_WIDTHS,
  type ImageDeliveryConfig,
  type ImageDeliveryConfigInput,
  type ImageTransformInput,
  serializeImageDeliveryConfig,
  serializeImageTransform,
  MAX_ASSET_DELIVERY_REQUESTS,
} from './delivery-config.js'
export { assetVariantKey, imageEditOptions } from './image-edit.js'
export {
  type AssetImageOptions,
  cropCenter,
  focalPointOf,
  isCentered,
  objectPositionOf,
  outputSizeOf,
  toEditorValue,
  toStoredOptions,
} from './image-options.js'
export {
  crop,
  dpr,
  flip,
  format,
  gravityFocus,
  gravitySmart,
  type ImgproxyFormat,
  type ImgproxyOptions,
  ImgproxyTransform,
  imgproxyTransform,
  type ImgproxyResizeOptions,
  type ImgproxyResizeType,
  parseImgproxyOptions,
  quality,
  readWatermarkPlacement,
  resize,
  rotate,
  width,
} from './imgproxy.js'
export {
  DEFAULT_ASSET_PROXY_BASE,
  DOWNLOAD_ORIGINAL_PARAM,
  EDITOR_MAX_IMAGE_WIDTH,
  type ImageProxyResult,
  type ImageProxySourcesOptions,
  assetDownloadUrl,
  ASSET_EDITOR_PREVIEW_OPTIONS,
  assetProxyUrl,
  assetThumbOptions,
  imageProxySources,
  originalDownloadUrl,
  PROXY_CLEAN_PARAM,
  resolveDeliveryWidths,
} from './proxy-url.js'
export {
  type AssetWatermark,
  type AssetWatermarkConfig,
  assetWatermarkSetting,
  placementWatermark,
  type WatermarkPlacement,
} from './watermark.js'
export {
  thumbhashPlaceholderStyle,
  thumbhashToDataUrl,
} from './thumbhash-placeholder.js'
