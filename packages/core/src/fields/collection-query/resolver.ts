import { isPlainObject } from 'es-toolkit'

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
  propsShaper,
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
  collection: CollectionSchema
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
  input: unknown,
  options: CollectionResolverOptions,
): Request | Failed {
  const { value, config } = isPlainObject(input) ? input : {}
  if (!isPlainObject(config) || typeof config['collection'] !== 'string') {
    return { error: 'Not a collection field input' }
  }
  const checked = config as unknown as CollectionQueryConfig
  if (!options.declared(checked)) {
    return { error: 'The app declares no such collection field' }
  }
  const collection = options.collection(checked.collection)
  if (!collection) {
    return { error: `The app defines no collection "${checked.collection}"` }
  }
  const stored = isPlainObject(value) ? value : {}
  const { query, ids } =
    checked.kind === 'pick'
      ? pickQuery(checked, stored)
      : { query: listQuery(checked, collection, stored), ids: null }
  return {
    config: checked,
    collection,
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
  return createListResolver<CollectionQuery, Request, Item>({
    name: COLLECTION_RESOLVER_NAME,
    requestOf: (input) => requestOf(input, options),
    read: options.read,
    responder: () => {
      const shape = propsShaper(options.props, resolveCollectionItems)
      return async (request, page) => {
        const items = (await shape(
          request.key,
          request.collection,
          page.items,
          request.config.resolve,
        )) as Item[]
        return request.ids
          ? { items: inPickOrder(items, request.ids), nextCursor: null }
          : { items, nextCursor: page.nextCursor }
      }
    },
  })
}

/** The editor canvas collection resolver, reading drafts with the editor's session. */
export function createEditorCollectionResolver({
  collections,
  source,
  props,
}: {
  collections: CollectionRegistry
  source: ContentSource
  props: Omit<PropsResolverConfig, 'cachedResolve'>
}) {
  return createCollectionResolver({
    collection: (name) => collections[name],
    read: (queries, { signal }) =>
      createCollectionBatchReader(withSignal(source, signal), collections, {
        drafts: true,
      })(queries),
    props,
    declared: () => true,
  })
}
