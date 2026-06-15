import type { FetchedDocumentVariant } from './fetch.js'

/** Per-slug cache tag — invalidated when content for that slug republishes. */
export function pageCacheTag(slug: string): string {
  return `page:${normaliseSlug(slug)}`
}

/** Per-document cache tag — invalidates every cached page for the document on any sibling-variant change (covers new variant windows taking over). */
export function documentCacheTag(documentId: string): string {
  return `document:${documentId}`
}

/** Per-symbol cache tag — pages embedding the symbol tag themselves so a symbol republish invalidates every consumer. */
export function symbolCacheTag(symbolId: string): string {
  return `symbol:${symbolId}`
}

/** Per-variant cache tag — invalidates all pages rendering the variant on settings changes (start_at/end_at/display_name/order_index/delete). */
export function variantCacheTag(variantId: string): string {
  return `variant:${variantId}`
}

/**
 * Seconds until the next time-window boundary (`start_at` or `end_at`) for the
 * given variant. Pass to `cacheLife({ revalidate })` so the cache flips at the
 * boundary. Returns null when neither edge is set or both are in the past.
 */
export function secondsUntilNextWindowFlip(
  variant: Pick<FetchedDocumentVariant, 'startAt' | 'endAt'>,
  at: Date,
): number | null {
  const now = at.getTime()
  const candidates: number[] = []
  if (variant.startAt) {
    const t = new Date(variant.startAt).getTime()
    if (Number.isFinite(t) && t > now) candidates.push(t)
  }
  if (variant.endAt) {
    const t = new Date(variant.endAt).getTime()
    if (Number.isFinite(t) && t > now) candidates.push(t)
  }
  if (candidates.length === 0) return null
  return Math.max(1, Math.ceil((Math.min(...candidates) - now) / 1000))
}

function normaliseSlug(slug: string): string {
  return slug.replace(/^\/+/u, '').replace(/\/+$/u, '') || '/'
}
