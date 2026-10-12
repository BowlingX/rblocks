import type { CollectionSchema, MetaPropsOf } from '@rblocks/core/schema'
import type * as z from 'zod'

import { createPropsResolver } from '@rblocks/core/cms/static'
import {
  type CollectionCountArgs,
  type CollectionFieldKey,
  type CollectionFind,
  type CollectionFindArgs,
  type CollectionItem,
  collectionCacheTag,
  type ExpandedItem,
  type Page,
  type ReferenceFieldKey,
  collectionReads,
  createCollectionClient,
  pickFieldsSchema,
  referencedCollections,
} from '@rblocks/core/content'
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
  const collection = appById(appId).collections[name]
  if (!collection) {
    throw new Error(
      `@rblocks/next: app "${appId}" defines no collection "${name}".`,
    )
  }
  const { expand = [] } = args as CollectionFindArgs<CollectionSchema>
  const expanded = referencedCollections(collection, expand)
  cacheTag(
    ...new Set(
      [collection, ...expanded].map((tagged) =>
        collectionCacheTag(tagged.name),
      ),
    ),
  )
  const result = await readPublished<unknown>(`collection "${name}"`, () => {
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

/** Cached reads of one collection's live items; a publish (or, without a publish flow, any save) of the collection refreshes them. */
export function cachedCollection<C extends CollectionSchema>(
  appId: string,
  collection: C,
) {
  const find: CollectionFind<C> = <
    K extends CollectionFieldKey<C>,
    E extends K & ReferenceFieldKey<C>,
  >(
    args: CollectionFindArgs<C, K, E> = {},
  ) =>
    cachedRead(appId, collection.name, 'find', args) as Promise<
      Page<ExpandedItem<C, K, E>>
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
  }
}

export type CachedCollection<C extends CollectionSchema> = ReturnType<
  typeof cachedCollection<C>
>
