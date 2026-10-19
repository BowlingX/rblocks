import type { NamedResolver } from '#cms/external-data/types.js'
import type { CollectionItem } from '#content/collections/types.js'
import type {
  CollectionRegistry,
  CollectionSchema,
} from '#schema/collection.js'

import {
  type PropsResolverConfig,
  resolveCollectionItems,
} from '#cms/static/resolve-props.js'
import {
  type CollectionQuery,
  createCollectionBatchReader,
} from '#content/collections/batch.js'
import { treeReferenceKeys } from '#content/collections/expand.js'
import { type ContentSource, withSignal } from '#content/source.js'
import { COLLECTION_RESOLVER_NAME } from '#schema/collection.js'
import { canonicalJson } from '#utils/canonical-json'
import { isUuid } from '#utils/uuid'

import type {
  CollectionListConfig,
  CollectionPickConfig,
  CollectionQueryConfig,
} from './config.js'

import {
  createListResolver,
  editableConditions,
  editableOrder,
  type Failed,
  type ReadSettled,
} from '../list-field/resolver.js'
import { isItemReference } from '../reference/helpers.js'

type Item = CollectionItem<CollectionSchema>

export interface CollectionResolverOptions {
  collection: (name: string) => CollectionSchema | undefined
  /** Settles each query on its own, so a failure fails only its fields. */
  read: ReadSettled<CollectionQuery, Item>
  props: Omit<PropsResolverConfig, 'cachedResolve'>
  /** Admits only configs of declared fields, since anyone can call the resolve action. */
  declared: (config: CollectionQueryConfig) => boolean
}

interface Request {
  config: CollectionQueryConfig
  owner: CollectionSchema
  resolve: readonly string[]
  query: CollectionQuery | null
  key: string
  ids: string[] | null
}

function reads(config: CollectionQueryConfig) {
  return {
    collection: config.collection,
    fields: config.fields ?? undefined,
    expand: config.expand,
  }
}

function listQuery(
  config: CollectionListConfig,
  collection: CollectionSchema,
  value: Record<string, unknown>,
): CollectionQuery {
  const where = {
    ...config.where,
    ...editableConditions(
      config.editable.where,
      treeReferenceKeys(collection, config.editable.where),
      value,
    ),
  }
  return {
    ...reads(config),
    where: Object.keys(where).length > 0 ? where : undefined,
    ...editableOrder(config, config.editable.orderBy, value),
    after: isUuid(value['after']) ? value['after'] : undefined,
  }
}

function pickQuery(
  config: CollectionPickConfig,
  value: Record<string, unknown>,
) {
  const items = Array.isArray(value['items']) ? value['items'] : []
  const ids = [
    ...new Set(
      items.flatMap((item) =>
        isItemReference(item) && item.collection === config.collection
          ? [item.id]
          : [],
      ),
    ),
  ].slice(0, config.max)
  const query: CollectionQuery | null =
    ids.length > 0
      ? { ...reads(config), where: { $id: { in: ids } }, first: ids.length }
      : null
  return { query, ids }
}

function requestOf(
  config: CollectionQueryConfig,
  stored: Record<string, unknown>,
  options: CollectionResolverOptions,
): Request | Failed {
  const collection = options.collection(config.collection)
  if (!collection) {
    return { error: `The app defines no collection "${config.collection}"` }
  }
  const { query, ids } =
    config.kind === 'pick'
      ? pickQuery(config, stored)
      : { query: listQuery(config, collection, stored), ids: null }
  return {
    config,
    owner: collection,
    resolve: config.resolve,
    query,
    ids,
    key: query ? canonicalJson(query) : '',
  }
}

function inPickOrder(items: readonly Item[], ids: readonly string[]) {
  const byId = new Map(items.map((item) => [item.id, item]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}

/** Resolves `collectionQuery` and `collectionPick` fields, reading each distinct query once per batch. */
export function createCollectionResolver(
  options: CollectionResolverOptions,
): NamedResolver {
  return createListResolver<
    CollectionQueryConfig,
    CollectionQuery,
    CollectionSchema,
    Request,
    Item
  >({
    name: COLLECTION_RESOLVER_NAME,
    label: 'collection',
    isConfig: (config) => typeof config['collection'] === 'string',
    declared: options.declared,
    requestOf: (config, stored) => requestOf(config, stored, options),
    read: options.read,
    props: options.props,
    resolveItems: resolveCollectionItems,
    respond: (request, items, page) =>
      request.ids
        ? { items: inPickOrder(items as Item[], request.ids), nextCursor: null }
        : { items, nextCursor: page.nextCursor },
  })
}

/** The editor's collection resolver, reading drafts unless `drafts` is false, with the editor's session; `declared` defaults to every config. */
export function createEditorCollectionResolver({
  collections,
  source,
  props,
  drafts = true,
  declared = () => true,
}: {
  collections: CollectionRegistry
  source: ContentSource
  props: Omit<PropsResolverConfig, 'cachedResolve'>
  drafts?: boolean
  declared?: CollectionResolverOptions['declared']
}) {
  return createCollectionResolver({
    collection: (name) => collections[name],
    read: (queries, { signal }) =>
      createCollectionBatchReader(withSignal(source, signal), collections, {
        drafts,
      })(queries),
    props,
    declared,
  })
}
