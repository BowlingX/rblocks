import 'server-only'
import type { CollectionRegistry } from '@rblocks/core/schema'

import { type CachedCollection, cachedCollection } from './collections.js'

export type { CachedCollection } from './collections.js'

/**
 * The app's content, read with its machine client and cached until a publish
 * changes it: `content.collections.<name>.find(…)`.
 */
export function createContentApi<TCollections extends CollectionRegistry>(app: {
  id: string
  collections: TCollections
}) {
  const collections = Object.fromEntries(
    Object.entries(app.collections).map(([name, collection]) => [
      name,
      cachedCollection(app.id, collection),
    ]),
  ) as { [K in keyof TCollections]: CachedCollection<TCollections[K]> }
  return { collections }
}

export type ContentApi<TCollections extends CollectionRegistry> = ReturnType<
  typeof createContentApi<TCollections>
>
