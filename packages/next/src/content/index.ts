import 'server-only'
import type {
  CollectionRegistry,
  DocumentTypeRegistry,
} from '@rblocks/core/schema'

import { DEFAULT_APP_ID } from '../apps.js'
import { type CachedCollection, cachedCollection } from './collections.js'
import { cachedDocuments } from './documents.js'

export type { CachedCollection } from './collections.js'
export type { CachedDocuments, PublishedContext } from './documents.js'

/** The app's content, cached until a publish changes it; pass only `collections`, `documentTypeRegistry` (both for their types) and `id` in modules the app imports. */
export function createContentApi<
  TCollections extends CollectionRegistry,
  TDocs extends DocumentTypeRegistry = DocumentTypeRegistry,
>(app: {
  id?: string
  collections: TCollections
  documentTypeRegistry?: TDocs
}) {
  const appId = app.id ?? DEFAULT_APP_ID
  const collections = Object.fromEntries(
    Object.entries(app.collections).map(([name, collection]) => [
      name,
      cachedCollection(appId, collection),
    ]),
  ) as {
    [K in keyof TCollections]: CachedCollection<TCollections[K]>
  }
  return { collections, documents: cachedDocuments<TDocs>(appId) }
}

export type ContentApi<
  TCollections extends CollectionRegistry,
  TDocs extends DocumentTypeRegistry = DocumentTypeRegistry,
> = ReturnType<typeof createContentApi<TCollections, TDocs>>
