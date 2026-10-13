'use client'

import type { ExternalDataStore } from '#cms'
import type { CollectionQueryConfig } from '#fields/collection-query/config.js'
import type { CollectionRegistry, ExternalFieldDescriptor } from '#schema'

import { useCollectionBursts } from '#cms/collections/use-collection-refresh.js'
import {
  readCollections,
  treeReferenceKeys,
  withinKeys,
} from '#content/collections/expand.js'
import { COLLECTION_RESOLVER_NAME } from '#schema/collection.js'

const NO_COLLECTIONS: CollectionRegistry = {}

/** Whether a collection field reads or expands one of the `changed` collections. */
function readsAny(
  { resolverConfig }: ExternalFieldDescriptor,
  changed: ReadonlySet<string>,
  collections: CollectionRegistry,
) {
  const config = resolverConfig as CollectionQueryConfig
  const schema = collections[config.collection]
  return (
    changed.has(config.collection) ||
    (!!schema &&
      readCollections(schema, {
        expand: config.expand,
        subtrees:
          config.kind === 'query'
            ? [
                ...withinKeys(config.where),
                ...treeReferenceKeys(schema, config.editable.where),
              ]
            : [],
      }).some(({ name }) => changed.has(name)))
  )
}

/** Re-resolves the page's collection fields that read a changed collection once per burst of item writes, so the canvas follows edits to the drafts it shows; pickers follow through the bumped collection versions. */
export function useCollectionFieldRefresh(
  externalDataStore: ExternalDataStore | undefined,
  collections: CollectionRegistry = NO_COLLECTIONS,
) {
  useCollectionBursts((changed) => {
    if (!externalDataStore || changed === 'all') return
    externalDataStore.refreshResolver(
      COLLECTION_RESOLVER_NAME,
      undefined,
      (descriptor) => readsAny(descriptor, changed, collections),
    )
  })
}
