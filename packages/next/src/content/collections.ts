import type { CollectionSchema } from '@rblocks/core/schema'

import {
  type CollectionCountArgs,
  type CollectionFindArgs,
  type CollectionItem,
  collectionCacheTag,
  collectionReads,
  createCollectionClient,
  type Page,
} from '@rblocks/core/content'
import { cacheLife, cacheTag } from 'next/cache'

import { appById } from '../apps.js'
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
  cacheLife('max')
  return result
}

/** Cached reads of one collection's live items; a publish (or, without a publish flow, any save) of the collection refreshes them. */
export function cachedCollection<C extends CollectionSchema>(
  appId: string,
  collection: C,
) {
  const find = (args: CollectionFindArgs<C> = {}) =>
    cachedRead(appId, collection.name, 'find', args) as Promise<
      Page<CollectionItem<C>>
    >
  return {
    collection,
    find,
    count: (args: CollectionCountArgs<C> = {}) =>
      cachedRead(appId, collection.name, 'count', args) as Promise<number>,
    ...collectionReads(find),
  }
}

export type CachedCollection<C extends CollectionSchema> = ReturnType<
  typeof cachedCollection<C>
>
