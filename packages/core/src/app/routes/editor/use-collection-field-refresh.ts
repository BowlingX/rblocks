'use client'

import { useEffect, useMemo } from 'react'

import type { ExternalDataStore } from '#cms'
import type { CollectionQueryConfig } from '#fields/collection-query/config.js'
import type { CollectionRegistry, ExternalFieldDescriptor } from '#schema'

import {
  COLLECTION_REFRESH_BURST,
  useCollectionChanges,
} from '#cms/collections/use-collection-refresh.js'
import {
  readCollections,
  treeReferenceKeys,
  withinKeys,
} from '#content/collections/expand.js'
import { COLLECTION_RESOLVER_NAME } from '#schema/collection.js'
import { createBurstScheduler } from '#utils/burst-scheduler.js'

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

/** Re-resolves the page's collection fields that read a changed collection, once per burst of item writes, so the canvas follows edits to the drafts it shows. */
export function useCollectionFieldRefresh(
  externalDataStore: ExternalDataStore | undefined,
  collections: CollectionRegistry = NO_COLLECTIONS,
) {
  const refresh = useMemo(() => {
    if (!externalDataStore) return
    let changed = new Set<string>()
    const burst = createBurstScheduler(() => {
      const names = changed
      changed = new Set()
      externalDataStore.refreshResolver(
        COLLECTION_RESOLVER_NAME,
        undefined,
        (descriptor) => readsAny(descriptor, names, collections),
      )
    }, COLLECTION_REFRESH_BURST)
    return {
      cancel: burst.cancel,
      add(name: string) {
        changed.add(name)
        burst.schedule()
      },
    }
  }, [externalDataStore, collections])
  useEffect(() => refresh?.cancel, [refresh])
  useCollectionChanges((name) => {
    if (name) refresh?.add(name)
  })
}
