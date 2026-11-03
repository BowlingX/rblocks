'use client'

import type { ExternalDataStore } from '#cms/external-data/store/create-store.js'
import type { CollectionQueryConfig } from '#fields/collection-query/config.js'
import type {
  CollectionRegistry,
  DocumentTypeRegistry,
  ExternalFieldDescriptor,
} from '#schema'

import { useCollectionBursts } from '#cms/collections/use-collection-refresh.js'
import {
  readCollections,
  treeReferenceKeys,
  withinKeys,
} from '#content/collections/expand.js'
import {
  type DocumentListConfig,
  listedCollections,
} from '#fields/document-query/config.js'
import { COLLECTION_RESOLVER_NAME } from '#schema/collection.js'
import { DOCUMENTS_RESOLVER_NAME } from '#schema/document.js'

const NO_COLLECTIONS: CollectionRegistry = {}
const NO_DOCUMENT_TYPES: DocumentTypeRegistry = {}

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

/** Re-resolves the page's collection fields that read a changed collection, and document lists filtering within its tree, once per burst of item writes. */
export function useCollectionFieldRefresh(
  externalDataStore: ExternalDataStore | undefined,
  collections: CollectionRegistry = NO_COLLECTIONS,
  documentTypes: DocumentTypeRegistry = NO_DOCUMENT_TYPES,
) {
  useCollectionBursts((changed) => {
    if (!externalDataStore || changed === 'all') return
    externalDataStore.refreshResolver(
      COLLECTION_RESOLVER_NAME,
      undefined,
      (descriptor) => readsAny(descriptor, changed, collections),
    )
    externalDataStore.refreshResolver(
      DOCUMENTS_RESOLVER_NAME,
      undefined,
      ({ resolverConfig }) =>
        listedCollections(
          resolverConfig as DocumentListConfig,
          documentTypes,
        ).some((name) => changed.has(name)),
    )
  })
}
