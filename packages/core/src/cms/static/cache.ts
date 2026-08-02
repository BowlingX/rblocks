import type { FetchedDocument, FetchedDocumentVariant } from './fetch.js'

/** Per-slug cache tag — invalidated when content for that slug republishes or a live variant settings change affects its document. */
export function pageCacheTag(slug: string): string {
  return `page:${normaliseSlug(slug)}`
}

/** Per-symbol cache tag — pages embedding the symbol tag themselves so a symbol republish invalidates every consumer. */
export function symbolCacheTag(symbolId: string): string {
  return `symbol:${symbolId}`
}

/** Per-variant cache tag — invalidated on publish apply and on live settings events (start_at/end_at/display_name/order_index/delete) via the documentVariantChanged subscription. */
export function variantCacheTag(variantId: string): string {
  return `variant:${variantId}`
}

/**
 * Every cache tag a fetched document's consumer must register: its variant,
 * every transitively inlined symbol, and each ancestor slug. Symbols
 * additionally tag their own document id so republishing the symbol
 * invalidates consumers that fetched it by slug.
 */
export function fetchedDocumentCacheTags(
  fetched: Pick<
    FetchedDocument,
    'variant' | 'inlinedSymbolIds' | 'breadcrumbSlugs'
  >,
  kind: 'page' | 'symbol',
): string[] {
  const tags = [
    variantCacheTag(fetched.variant.rowId),
    ...fetched.inlinedSymbolIds.map(symbolCacheTag),
    ...fetched.breadcrumbSlugs.map(pageCacheTag),
  ]
  if (kind === 'symbol') tags.push(symbolCacheTag(fetched.variant.documentId))
  return tags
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
