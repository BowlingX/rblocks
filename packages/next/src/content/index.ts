import 'server-only'
import type { CollectionRegistry } from '@rblocks/core/schema'

import { DEFAULT_APP_ID } from '../apps.js'
import { type CachedCollection, cachedCollection } from './collections.js'

export type {
  CachedCollection,
  ExpandedItem,
  ReferenceFieldKey,
  ResolvedItem,
} from './collections.js'

/**
 * The app's content, read with its machine client and cached until a publish
 * changes it: `content.collections.<name>.find(…)`. Pass the app, or only its
 * `collections` (and `id` when it has one) where a module the app imports reads
 * content, e.g. a resolver.
 */
export function createContentApi<TCollections extends CollectionRegistry>(app: {
  id?: string
  collections: TCollections
}) {
  const appId = app.id ?? DEFAULT_APP_ID
  const collections = Object.fromEntries(
    Object.entries(app.collections).map(([name, collection]) => [
      name,
      cachedCollection(appId, collection),
    ]),
  ) as {
    [K in keyof TCollections]: CachedCollection<TCollections[K], TCollections>
  }
  return { collections }
}

export type ContentApi<TCollections extends CollectionRegistry> = ReturnType<
  typeof createContentApi<TCollections>
>
