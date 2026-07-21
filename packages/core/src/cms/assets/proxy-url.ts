import type { ImageDeliveryConfig } from './delivery-config.js'

import { DEFAULT_IMAGE_DELIVERY_WIDTHS } from './delivery-config.js'
import { imgproxyTransform, width } from './imgproxy.js'

/** Base path of the auth-gated proxy route. Overridable per workspace. */
export const DEFAULT_ASSET_PROXY_BASE = '/api/assets'

/**
 * URL for the auth-gated proxy route (`<base>/<id>/proxy/<raw imgproxy
 * options>`), for editor/picker use — static render uses signed imgproxy URLs
 * from the resolver.
 */
export function assetProxyUrl(
  id: string,
  options?: string,
  basePath: string = DEFAULT_ASSET_PROXY_BASE,
): string {
  const base = basePath.replace(/\/+$/u, '')
  return `${base}/${encodeURIComponent(id)}/proxy${options ? `/${options}` : ''}`
}

/**
 * imgproxy options for a square thumbnail (`rs:fill:<size>:<size>/f:webp`),
 * optionally scaled via `dpr` for high-density displays.
 */
export function assetThumbOptions(size: number, dpr = 1): string {
  const transform = imgproxyTransform()
    .resize({ type: 'fill', width: size, height: size })
    .format('webp')
  if (dpr > 1) transform.dpr(dpr)
  return transform.build()
}

export function assetDownloadUrl(
  id: string,
  basePath: string = DEFAULT_ASSET_PROXY_BASE,
): string {
  return `${basePath.replace(/\/+$/u, '')}/${encodeURIComponent(id)}/download`
}

export interface ImageProxyResult {
  src: string | null
  sources: { width: number; url: string }[]
}

/**
 * The responsive widths for an image config, deduped and ascending. Shared with
 * the backend delivery plan so the editor and static render agree on the set.
 */
export function resolveDeliveryWidths(
  image: ImageDeliveryConfig = {},
): number[] {
  const requested = image.widths?.length
    ? image.widths
    : DEFAULT_IMAGE_DELIVERY_WIDTHS
  const valid = requested.filter((w) => Number.isFinite(w) && w > 0)
  return [...new Set(valid)].toSorted((a, b) => a - b)
}

// Note: Maybe we could make this configurable; This is to reduce the impact on performance / rasterization work when
// using images within our editing canvas; Too large images have impact on zoom / transform performance
export const EDITOR_MAX_IMAGE_WIDTH = 1024

function clampWidths(widths: number[], maxWidth: number): number[] {
  const kept = widths.filter((w) => w <= maxWidth)
  if (kept.length === widths.length) return widths
  if (kept.at(-1) !== maxWidth) kept.push(maxWidth)
  return kept
}

export function imageProxySources(
  id: string,
  image: ImageDeliveryConfig = {},
  basePath?: string,
  maxWidth: number = EDITOR_MAX_IMAGE_WIDTH,
): ImageProxyResult {
  const widths = clampWidths(resolveDeliveryWidths(image), maxWidth)
  const sources = widths.map((w) => ({
    width: w,
    url: assetProxyUrl(
      id,
      [image.transform, width(w)].filter(Boolean).join('/'),
      basePath,
    ),
  }))
  return { src: sources.at(-1)?.url ?? null, sources }
}
