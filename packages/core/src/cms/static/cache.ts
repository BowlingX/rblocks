import type { FetchedDocument, FetchedDocumentVariant } from './fetch.js'

/** Per-slug cache tag — invalidated when content for that slug republishes or a live variant settings change affects its document. */
export function pageCacheTag(slug: string) {
  return `page:${normaliseSlug(slug)}`
}

/** Per-subtree cache tag. Lookups below the slug register it; only a URL change or delete of that slug invalidates it. */
export function subtreeCacheTag(slug: string) {
  return `subtree:${normaliseSlug(slug)}`
}

/** Slug paths of the pages above a slug: its URL prefixes, since slugs contain no `/` and folders add nothing to URLs. */
export function ancestorSlugPaths(slug: string) {
  const segments = slug.split('/').filter(Boolean)
  return segments.slice(1).map((_, i) => segments.slice(0, i + 1).join('/'))
}

/** Tags a page lookup by slug registers, found or not: its page tag plus the subtree tag of every ancestor. */
export function slugCacheTags(slug: string) {
  return [
    pageCacheTag(slug),
    ...ancestorSlugPaths(slug).map((path) => subtreeCacheTag(path)),
  ]
}

/** Per-symbol cache tag — pages embedding the symbol tag themselves so a symbol republish invalidates every consumer. */
export function symbolCacheTag(symbolId: string) {
  return `symbol:${symbolId}`
}

/** Per-symbol-slug cache tag. Symbol lookups register it, found or not, so publishing a symbol at that slug ends a cached miss. */
export function symbolSlugCacheTag(slug: string) {
  return `symbol-slug:${normaliseSlug(slug)}`
}

/** Per-collection cache tag. Listings and misses of a collection register it; publishing any of its items invalidates it. */
export function collectionCacheTag(name: string) {
  return `collection:${name}`
}

/** Per-item cache tag. A read naming one item by an identifying key registers it for the items it found; changing the item invalidates it. */
export function collectionItemCacheTag(id: string) {
  return `collection-item:${id}`
}

/** Tag of every item-tagged read of a collection. Invalidated when a reindex, a bulk publish or an asset change may have changed any of its items. */
export function collectionItemsCacheTag(name: string) {
  return `collection-items:${name}`
}

/** Per-variant cache tag. Invalidated on publish apply (publishChanged) and on live settings events such as start_at, end_at, display_name, order_index and delete (documentVariantChanged). */
export function variantCacheTag(variantId: string) {
  return `variant:${variantId}`
}

/**
 * Every cache tag a fetched document's consumer must register: its variant
 * and every transitively inlined symbol. Symbols additionally tag their own
 * document id so republishing the symbol invalidates consumers that fetched
 * it by slug.
 */
export function fetchedDocumentCacheTags(
  fetched: Pick<FetchedDocument, 'variant' | 'inlinedSymbolIds'>,
  kind: 'page' | 'symbol',
) {
  const tags = [
    variantCacheTag(fetched.variant.rowId),
    ...fetched.inlinedSymbolIds.map(symbolCacheTag),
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
) {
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

function normaliseSlug(slug: string) {
  return slug.replace(/^\/+/u, '').replace(/\/+$/u, '') || '/'
}
