import { isPlainObject } from 'es-toolkit'

import type { NamedResolver } from '#cms/external-data/types.js'
import type { CollectionItem } from '#content/collections/types.js'
import type { Page } from '#content/page.js'
import type { ContentSource } from '#content/source.js'
import type {
  CollectionRegistry,
  CollectionSchema,
} from '#schema/collection.js'
import type { AdapterContext } from '#schema/resolvers.js'

import { externalFieldsOf } from '#cms/external-data/scope.js'
import { createCachedResolve } from '#cms/static/resolve-external-fields.js'
import {
  type PropsResolverConfig,
  resolveCollectionItems,
} from '#cms/static/resolve-props.js'
import {
  type CollectionQuery,
  createCollectionBatchReader,
} from '#content/collections/batch.js'
import { treeReferenceKeys } from '#content/collections/expand.js'
import { COLLECTION_RESOLVER_NAME } from '#schema/collection.js'
import { resolveError } from '#schema/resolvers.js'
import { canonicalJson } from '#utils/canonical-json'
import { failureMessage } from '#utils/failure-message.js'
import { isUuid } from '#utils/uuid'

import type {
  CollectionListConfig,
  CollectionPickConfig,
  CollectionQueryConfig,
} from './config.js'

import { isItemReference } from '../reference/helpers.js'

const UNIQUE_QUERIES_MAX = 50

type ItemsPage = Page<CollectionItem<CollectionSchema>>

export interface CollectionResolverOptions {
  collection: (name: string) => CollectionSchema | undefined
  /** Settles each query on its own, so a failure fails only its fields. */
  read: (
    queries: readonly CollectionQuery[],
    context: AdapterContext,
  ) => Promise<PromiseSettledResult<ItemsPage>[]>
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

type Failed = { error: string }

function filterValue(value: unknown) {
  if (Array.isArray(value)) {
    const ids = [
      ...new Set(
        value.flatMap((item) => (isItemReference(item) ? [item.id] : [])),
      ),
    ]
    return ids.length > 0 ? ids : undefined
  }
  return value === true || typeof value === 'string' ? value : undefined
}

function editableWhere(
  config: CollectionListConfig,
  collection: CollectionSchema,
  stored: Record<string, unknown>,
) {
  const where: Record<string, unknown> = { ...config.where }
  const values = isPlainObject(stored['where']) ? stored['where'] : {}
  const within = isPlainObject(stored['within']) ? stored['within'] : {}
  const trees = new Set(treeReferenceKeys(collection, config.editable.where))
  for (const key of config.editable.where) {
    const value = filterValue(values[key])
    if (value === undefined) continue
    if (!Array.isArray(value)) where[key] = value
    else if (trees.has(key) && within[key] !== false) {
      where[key] = { within: value }
    } else where[key] = { in: value }
  }
  return Object.keys(where).length > 0 ? where : undefined
}

function clampFirst(config: CollectionListConfig, stored: unknown) {
  const max = config.editable.firstMax
  return max !== null && Number.isInteger(stored)
    ? Math.min(Math.max(stored as number, 1), max)
    : config.first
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
  const { editable } = config
  const direction = value['direction']
  return {
    ...reads(config),
    where: editableWhere(config, collection, value),
    orderBy:
      editable.orderBy.find((key) => key === value['orderBy']) ??
      config.orderBy ??
      undefined,
    direction:
      editable.direction && (direction === 'asc' || direction === 'desc')
        ? direction
        : config.direction,
    first: clampFirst(config, value['first']),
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

async function readPages(
  requests: readonly (Request | Failed)[],
  options: CollectionResolverOptions,
  context: AdapterContext,
) {
  const byKey = new Map<string, CollectionQuery>()
  for (const request of requests) {
    if ('query' in request && request.query) {
      byKey.set(request.key, request.query)
    }
  }
  const queries = [...byKey]
    .slice(0, UNIQUE_QUERIES_MAX)
    .toSorted(([a], [b]) => a.localeCompare(b))
  const settled = await options
    .read(
      queries.map(([, query]) => query),
      context,
    )
    .catch((reason: unknown) =>
      queries.map((): PromiseRejectedResult => ({
        status: 'rejected',
        reason,
      })),
    )
  return new Map(queries.map(([key], index) => [key, settled[index]!]))
}

function pageOf(
  request: Request,
  pages: ReadonlyMap<string, PromiseSettledResult<ItemsPage>>,
): ItemsPage | Failed {
  if (!request.query) return { items: [], nextCursor: null }
  const settled = pages.get(request.key)
  if (!settled) return { error: 'Too many collection lists in one request' }
  return settled.status === 'fulfilled'
    ? settled.value
    : { error: failureMessage(settled.reason) }
}

function inPickOrder(
  items: readonly CollectionItem<CollectionSchema>[],
  ids: readonly string[],
) {
  const byId = new Map(items.map((item) => [item.id, item]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}

/** Resolves `collectionQuery` and `collectionPick` fields, reading each distinct query once per batch. */
export function createCollectionResolver(
  options: CollectionResolverOptions,
): NamedResolver {
  return {
    name: COLLECTION_RESOLVER_NAME,
    adapter: async (inputs, context) => {
      const requests = inputs.map((input) => requestOf(input, options))
      const pages = await readPages(requests, options, context)
      const cachedResolve = createCachedResolve(options.props.resolve)
      const shaped = new Map<string, Promise<unknown[]>>()
      const shape = (request: Request, items: ItemsPage['items']) => {
        const { config, collection } = request
        if (config.resolve.length === 0) return items
        const key = `${request.key}\n${config.resolve.join()}`
        const pending =
          shaped.get(key) ??
          resolveCollectionItems(collection, items, config.resolve, {
            ...options.props,
            cachedResolve,
          })
        shaped.set(key, pending)
        return pending
      }
      return Promise.all(
        requests.map(async (request) => {
          if ('error' in request) return resolveError(request.error)
          const page = pageOf(request, pages)
          if ('error' in page) return resolveError(page.error)
          const items = await shape(request, page.items)
          return request.ids
            ? {
                items: inPickOrder(items as ItemsPage['items'], request.ids),
                nextCursor: null,
              }
            : { items, nextCursor: page.nextCursor }
        }),
      )
    },
  }
}

/** A `declared` check for the collection fields of these schemas. */
export function declaredIn(schemas: Iterable<object>) {
  const configs = new Set(
    [...schemas].flatMap((schema) =>
      externalFieldsOf(schema as never)
        .filter(({ resolver }) => resolver === COLLECTION_RESOLVER_NAME)
        .map(({ resolverConfig }) => canonicalJson(resolverConfig)),
    ),
  )
  return (config: CollectionQueryConfig) => configs.has(canonicalJson(config))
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
      createCollectionBatchReader(
        { ...source, fetchInit: { ...source.fetchInit, signal } },
        collections,
        { drafts: true },
      )(queries),
    props,
    declared: () => true,
  })
}
