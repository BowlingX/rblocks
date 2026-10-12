import type { ItemReferenceValue } from '@rblocks/core/fields'
import type {
  CollectionRegistry,
  CollectionSchema,
  MetaPropsOf,
} from '@rblocks/core/schema'
import type * as z from 'zod'

import { createPropsResolver } from '@rblocks/core/cms/static'
import {
  COLLECTION_PAGE_MAX,
  type CollectionCountArgs,
  type CollectionData,
  type CollectionFieldKey,
  type CollectionFind,
  type CollectionFindArgs,
  type CollectionItem,
  collectionCacheTag,
  collectionReads,
  createCollectionClient,
  type Page,
  pickFieldsSchema,
} from '@rblocks/core/content'
import { isItemReference } from '@rblocks/core/fields'
import { chunk } from 'es-toolkit'
import { cacheLife, cacheTag } from 'next/cache'

import { appById } from '../apps.js'
import { reportDegraded } from '../pages/degraded.js'
import { CMS_UNREACHABLE, readPublished } from '../published-read.js'
import { publishedContentSource } from './source.js'

type Method = 'find' | 'count'

const UNREACHABLE = { find: { items: [], nextCursor: null }, count: 0 }

async function cachedRead(
  appId: string,
  name: string,
  method: Method,
  args: object,
) {
  'use cache'
  cacheTag(collectionCacheTag(name))
  const result = await readPublished<unknown>(`collection "${name}"`, () => {
    const collection = appById(appId).collections[name]
    if (!collection) {
      throw new Error(
        `@rblocks/next: app "${appId}" defines no collection "${name}".`,
      )
    }
    const client = createCollectionClient(collection, publishedContentSource)
    return method === 'find'
      ? client.find(args as CollectionFindArgs<CollectionSchema>)
      : client.count(args as CollectionCountArgs<CollectionSchema>)
  })
  if (result === CMS_UNREACHABLE) {
    cacheLife('cms-unreachable')
    return UNREACHABLE[method]
  }
  return result
}

/** An item with its data, or the picked fields, shaped like component props: richtext rendered with its assets and links, asset and external fields resolved. */
export type ResolvedItem<
  C extends CollectionSchema,
  K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
  F extends K = K,
> = CollectionItem<C, K> & {
  props: MetaPropsOf<z.ZodObject<Pick<C['fields']['shape'], F>>>
}

async function resolveItems<
  C extends CollectionSchema,
  K extends CollectionFieldKey<C>,
  F extends K,
>(
  appId: string,
  collection: C,
  items: readonly CollectionItem<C, K>[],
  fields: readonly F[] | undefined,
): Promise<ResolvedItem<C, K, F>[]> {
  const app = appById(appId)
  const resolveProps = createPropsResolver(
    pickFieldsSchema(collection, fields),
    {
      resolve: app.resolve,
      resolveDocumentHref: app.resolveDocumentHref,
      onFailures: (failures) =>
        reportDegraded(
          appId,
          `items of collection "${collection.name}"`,
          failures,
        ),
    },
  )
  const props = await resolveProps(
    items.map((item) => item.data as Record<string, unknown>),
  )
  return items.map((item, index) => ({
    ...item,
    props: props[index] as ResolvedItem<C, K, F>['props'],
  }))
}

/** Top-level fields of a collection that hold item references. */
export type ReferenceFieldKey<C extends CollectionSchema> = {
  [K in CollectionFieldKey<C>]: NonNullable<
    CollectionData<C>[K & keyof CollectionData<C>]
  > extends ItemReferenceValue | readonly ItemReferenceValue[]
    ? K
    : never
}[CollectionFieldKey<C>]

type Expanded<R extends CollectionRegistry, V> = V extends readonly (infer E)[]
  ? Expanded<R, E>[]
  : V extends ItemReferenceValue<infer N>
    ? V & { item: N extends keyof R ? CollectionItem<R[N]> | null : null }
    : V

/** An item whose reference fields `E` carry the live referenced item under `item`, null when it is not live. */
export type ExpandedItem<
  R extends CollectionRegistry,
  C extends CollectionSchema,
  K extends CollectionFieldKey<C>,
  E extends K,
> = Omit<CollectionItem<C, K>, 'data'> & {
  data: Omit<CollectionItem<C, K>['data'], E> & {
    [P in E]: Expanded<R, CollectionData<C>[P & keyof CollectionData<C>]>
  }
}

async function liveItemsById(
  appId: string,
  references: readonly ItemReferenceValue[],
) {
  const { collections } = appById(appId)
  const byCollection = Map.groupBy(
    references.filter(({ collection }) => collections[collection]),
    ({ collection }) => collection,
  )
  const pages = await Promise.all(
    [...byCollection].flatMap(([name, refs]) =>
      chunk(
        [...new Set(refs.map(({ id }) => id))].toSorted(),
        COLLECTION_PAGE_MAX,
      ).map(
        (ids) =>
          cachedRead(appId, name, 'find', {
            where: { $id: { in: ids } },
            first: ids.length,
          }) as Promise<Page<CollectionItem<CollectionSchema>>>,
      ),
    ),
  )
  return new Map(
    pages.flatMap((page) => page.items).map((item) => [item.id, item]),
  )
}

async function expandItems<T extends { data: object }>(
  appId: string,
  items: readonly T[],
  fields: readonly string[],
) {
  const valueOf = (item: T, field: string) =>
    (item.data as Record<string, unknown>)[field]
  const found = await liveItemsById(
    appId,
    items
      .flatMap((item) =>
        fields.flatMap((field) => [valueOf(item, field)].flat()),
      )
      .filter((value) => isItemReference(value)),
  )
  const withItem = (value: unknown) =>
    isItemReference(value)
      ? { ...value, item: found.get(value.id) ?? null }
      : value
  return items.map((item) => ({
    ...item,
    data: {
      ...item.data,
      ...Object.fromEntries(
        fields.map((field) => {
          const value = valueOf(item, field)
          return [
            field,
            Array.isArray(value)
              ? value.map((entry) => withItem(entry))
              : withItem(value),
          ]
        }),
      ),
    },
  }))
}

/** Cached reads of one collection's live items; a publish (or, without a publish flow, any save) of the collection refreshes them. */
export function cachedCollection<
  C extends CollectionSchema,
  R extends CollectionRegistry = CollectionRegistry,
>(appId: string, collection: C) {
  const find: CollectionFind<C> = <K extends CollectionFieldKey<C>>(
    args: CollectionFindArgs<C, K> = {},
  ) =>
    cachedRead(appId, collection.name, 'find', args) as Promise<
      Page<CollectionItem<C, K>>
    >
  return {
    collection,
    find,
    count: (args: CollectionCountArgs<C> = {}) =>
      cachedRead(appId, collection.name, 'count', args) as Promise<number>,
    ...collectionReads(find),
    /** The items with their data, or only `fields`, shaped like component props under `props`, in one request per resolver; call it in the cached function that reads them. */
    resolve: <
      K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
      F extends K = K,
    >(
      items: readonly CollectionItem<C, K>[],
      fields?: readonly F[],
    ) => resolveItems(appId, collection, items, fields),
    /** The items with the live items their reference `fields` point at under each reference's `item`, in one cached read per referenced collection; call it in the cached function that reads them. */
    expand: <
      K extends CollectionFieldKey<C>,
      E extends K & ReferenceFieldKey<C>,
    >(
      items: readonly CollectionItem<C, K>[],
      fields: readonly E[],
    ) =>
      expandItems(appId, items, fields) as Promise<ExpandedItem<R, C, K, E>[]>,
  }
}

export type CachedCollection<
  C extends CollectionSchema,
  R extends CollectionRegistry = CollectionRegistry,
> = ReturnType<typeof cachedCollection<C, R>>
