import type { ImageDeliveryConfig } from './delivery-config.js'

import { DEFAULT_IMAGE_DELIVERY_WIDTHS } from './delivery-config.js'
import { format, imgproxyTransform, resize, width } from './imgproxy.js'

/** Base path of the auth-gated proxy route. Overridable per workspace. */
export const DEFAULT_ASSET_PROXY_BASE = '/api/assets'

/** Query flag that asks the proxy route for the unmarked source. */
export const PROXY_CLEAN_PARAM = 'clean'

/** Query flag that asks the download route for the session-gated original. */
export const DOWNLOAD_ORIGINAL_PARAM = 'original'

function withQuery(url: string, query: Record<string, string | undefined>) {
  const search = Object.entries(query)
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&')
  if (!search) return url
  return `${url}${url.includes('?') ? '&' : '?'}${search}`
}

function routeBase(basePath: string) {
  return basePath.replace(/\/+$/u, '')
}

/**
 * URL for the auth-gated proxy route (`<base>/<id>/proxy/<raw imgproxy
 * options>`), for editor/picker use; static render uses signed imgproxy URLs
 * from the resolver.
 */
export function assetProxyUrl(
  id: string,
  options?: string,
  basePath: string = DEFAULT_ASSET_PROXY_BASE,
  { clean = false } = {},
) {
  const path = `${routeBase(basePath)}/${encodeURIComponent(id)}/proxy`
  return withQuery(`${path}${options ? `/${options}` : ''}`, {
    [PROXY_CLEAN_PARAM]: clean ? '1' : undefined,
  })
}

/**
 * imgproxy options for a square thumbnail (`rs:fill:<size>:<size>/f:webp`),
 * optionally scaled via `dpr` for high-density displays.
 */
export function assetThumbOptions(size: number, dpr = 1) {
  const transform = imgproxyTransform()
    .resize({ type: 'fill', width: size, height: size })
    .format('webp')
  if (dpr > 1) transform.dpr(dpr)
  return transform.build()
}

export function assetDownloadUrl(
  id: string,
  basePath: string = DEFAULT_ASSET_PROXY_BASE,
  version?: string,
  { original = false } = {},
) {
  return withQuery(
    `${routeBase(basePath)}/${encodeURIComponent(id)}/download`,
    { v: version, [DOWNLOAD_ORIGINAL_PARAM]: original ? '1' : undefined },
  )
}

/** The session-gated original behind a delivered `downloadUrl`. */
export function originalDownloadUrl(downloadUrl: string) {
  return withQuery(downloadUrl, { [DOWNLOAD_ORIGINAL_PARAM]: '1' })
}

export interface ImageProxyResult {
  src: string | null
  sources: { width: number; url: string }[]
}

/**
 * The responsive widths for an image config, deduped and ascending. Shared with
 * the backend delivery plan so the editor and static render agree on the set.
 */
export function resolveDeliveryWidths(image: ImageDeliveryConfig = {}) {
  const requested = image.widths?.length
    ? image.widths
    : DEFAULT_IMAGE_DELIVERY_WIDTHS
  const valid = requested.filter((w) => Number.isFinite(w) && w > 0)
  return [...new Set(valid)].toSorted((a, b) => a - b)
}

// Oversized images cost rasterization work on canvas zoom/transform.
export const EDITOR_MAX_IMAGE_WIDTH = 1024

function clampWidths(widths: number[], maxWidth: number) {
  const kept = widths.filter((w) => w <= maxWidth)
  if (kept.length === widths.length) return widths
  if (kept.at(-1) !== maxWidth) kept.push(maxWidth)
  return kept
}

export interface ImageProxySourcesOptions {
  /** The field's shared delivery config: responsive widths and the developer transform. */
  image?: ImageDeliveryConfig
  /** Per-value edit chain, applied after the developer transform. */
  edit?: string
  basePath?: string
  maxWidth?: number
  /** The asset's `updatedAt`, so a changed asset misses the browser cache. */
  version?: string
}

export function imageProxySources(
  id: string,
  {
    image = {},
    edit,
    basePath,
    maxWidth = EDITOR_MAX_IMAGE_WIDTH,
    version,
  }: ImageProxySourcesOptions = {},
) {
  const widths = clampWidths(resolveDeliveryWidths(image), maxWidth)
  const sources = widths.map((w) => ({
    width: w,
    url: withQuery(
      assetProxyUrl(
        id,
        [image.transform, edit, width(w)].filter(Boolean).join('/'),
        basePath,
      ),
      { v: version },
    ),
  }))
  return { src: sources.at(-1)?.url ?? null, sources }
}

/**
 * Options for the crop dialog's preview: the untouched source, bounded on both
 * axes. Never the delivery chain, because a crop is fractions of the source.
 */
export const ASSET_EDITOR_PREVIEW_OPTIONS = [
  resize({
    type: 'fit',
    width: EDITOR_MAX_IMAGE_WIDTH,
    height: EDITOR_MAX_IMAGE_WIDTH,
  }),
  format('webp'),
].join('/')
