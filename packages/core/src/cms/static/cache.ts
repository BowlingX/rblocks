import type { FetchedDocument } from './fetch.js'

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

/** Per-collection tag of listings and misses; publishing any of its items invalidates it. */
export function collectionCacheTag(name: string) {
  return `collection:${name}`
}

/** Per-item tag of reads naming one item by an identifying key; changing the item invalidates it. */
export function collectionItemCacheTag(id: string) {
  return `collection-item:${id}`
}

/** Tag of every item-tagged read of a collection; reindexes, bulk publishes and asset changes invalidate it. */
export function collectionItemsCacheTag(name: string) {
  return `collection-items:${name}`
}

/** Tag of every document listing, count and miss; page tree, page content and variant changes invalidate it. */
export function documentsCacheTag() {
  return 'documents'
}

/** Per-variant cache tag; publishes, live settings changes and window flips invalidate it. */
export function variantCacheTag(variantId: string) {
  return `variant:${variantId}`
}

/** Tags of a read that found the page `item` by an identifying key. */
export function documentItemTags(item: {
  tree: { slugPath: string }
  variant: { id: string }
  ancestors?: readonly { variant: { id: string } }[]
}) {
  return [
    ...slugCacheTags(item.tree.slugPath),
    variantCacheTag(item.variant.id),
    ...(item.ancestors
      ? ancestorSlugPaths(item.tree.slugPath).map((path) => pageCacheTag(path))
      : []),
    ...(item.ancestors ?? []).map((ancestor) =>
      variantCacheTag(ancestor.variant.id),
    ),
  ]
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

function normaliseSlug(slug: string) {
  return slug.replace(/^\/+/u, '').replace(/\/+$/u, '') || '/'
}
