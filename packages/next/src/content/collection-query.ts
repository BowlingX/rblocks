import { createCollectionResolver } from '@rblocks/core/cms/resolvers'
import { COLLECTION_RESOLVER_NAME } from '@rblocks/core/schema'

import { appById } from '#apps.js'
import { cachedCollectionQueries } from '#content/collections.js'
import { declaredFor, propsConfigOf, readCached } from '#content/read.js'

/** Resolves the app's declared collection fields from cached live reads. */
export function collectionQueryResolver(appId: string) {
  return createCollectionResolver({
    collection: (name) => appById(appId).collections[name],
    read: (queries) =>
      readCached('collections', 'batch', () =>
        cachedCollectionQueries(appId, queries),
      ) as never,
    props: propsConfigOf(appId, 'items of a collection field'),
    declared: (config) =>
      declaredFor(appById(appId), COLLECTION_RESOLVER_NAME)(config),
  })
}
