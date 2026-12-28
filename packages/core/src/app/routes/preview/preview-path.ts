import { PREVIEW_SEGMENT } from '#app/routes/editor/workspace-splat.js'
import { safeParseISO } from '#utils/format-datetime.js'
import {
  clampViewportWidth,
  VIEWPORT_WIDTHS,
  viewportForWidth,
  type ViewportPresetId,
} from '#viewport'

const PREVIEW_ONLY_PARAMS = ['sv', 'at', 'viewport', 'source']

export interface PreviewLocation {
  pathname: string
  search: string
}

function trimTrailingSlash(pathname: string) {
  return pathname.length > 1 && pathname.endsWith('/')
    ? pathname.slice(0, -1)
    : pathname
}

function toLocation(
  pathname: string,
  params: URLSearchParams,
): PreviewLocation {
  const query = params.toString()
  return { pathname, search: query ? `?${query}` : '' }
}

export function isPreviewPath(pathname: string) {
  return trimTrailingSlash(pathname).endsWith(`/${PREVIEW_SEGMENT}`)
}

export function buildPreviewPath(
  pathname: string,
  search: string,
  width?: number,
): PreviewLocation {
  const base = trimTrailingSlash(pathname)
  const path = isPreviewPath(base) ? base : `${base}/${PREVIEW_SEGMENT}`
  const params = new URLSearchParams(search)
  if (width) {
    params.set('viewport', presetOfWidth(width) ?? String(width))
  }
  return toLocation(path, params)
}

export function buildExitPath(
  pathname: string,
  search: string,
): PreviewLocation {
  const base = trimTrailingSlash(pathname)
  const path = isPreviewPath(base)
    ? base.slice(0, -(PREVIEW_SEGMENT.length + 1))
    : base
  const params = new URLSearchParams(search)
  for (const key of PREVIEW_ONLY_PARAMS) params.delete(key)
  return toLocation(path || '/', params)
}

/** The preset of exactly this width. */
export function presetOfWidth(width: number): ViewportPresetId | null {
  const viewport = viewportForWidth(width)
  return VIEWPORT_WIDTHS[viewport] === width ? viewport : null
}

/** The width a `viewport` param asks for: a preset's, or the number it is. */
export function parseViewportParam(raw: string | null): number | null {
  if (raw == null) return null
  if (Object.hasOwn(VIEWPORT_WIDTHS, raw)) {
    return VIEWPORT_WIDTHS[raw as ViewportPresetId]
  }
  return /^\d{1,5}$/u.test(raw) ? clampViewportWidth(Number(raw)) : null
}

export function parseAtParam(raw: string | null): string | null {
  return safeParseISO(raw)?.toISOString() ?? null
}

export function parseSourceParam(raw: string | null) {
  return raw === 'live' ? raw : null
}
