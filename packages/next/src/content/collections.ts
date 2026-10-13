import type { CollectionSchema } from '@rblocks/core/schema'

import { isTransientRequestError } from '@rblocks/core/cms'
import {
  failureMessage,
  type PropsResolverConfig,
  resolveCollectionItems,
} from '@rblocks/core/cms/static'
import {
  type CollectionCountArgs,
  type CollectionFieldKey,
  type CollectionFind,
  type CollectionFindArgs,
  type CollectionQuery,
  collectionCacheTag,
  type ExpandedItem,
  type ExpandPath,
  expandPaths,
  type ItemResolvePath,
  type ItemWithProps,
  type Page,
  type ReferrersEntry,
  type WithReferrers,
  collectionReads,
  createCollectionBatchReader,
  createCollectionClient,
  readCollections,
  referrerNames,
  withinKeys,
} from '@rblocks/core/content'
import { cacheLife, cacheTag } from 'next/cache'

import type { App } from '../define.js'

import { appById } from '../apps.js'
import { reportDegraded } from '../pages/degraded.js'
import { CMS_UNREACHABLE, readPublished } from '../published-read.js'
import { publishedContentSource } from './source.js'

type Method = 'find' | 'count'

const UNREACHABLE = { find: { items: [], nextCursor: null }, count: 0 }

function collectionOf(app: App, name: string) {
  const collection = app.collections[name]
  if (!collection) {
    throw new Error(
      `@rblocks/next: app "${app.id}" defines no collection "${name}".`,
    )
  }
  return collection
}

/** The cache tags of a read of `collection`, with the collections it names resolved through `app`. */
function readTags(
  app: App,
  collection: CollectionSchema,
  read: {
    expand?: readonly string[]
    where?: object | null
    referencedBy?: Readonly<Record<string, ReferrersEntry>>
  },
) {
  return readCollections(
    collection,
    {
      expand: read.expand,
      subtrees: withinKeys(read.where),
      referencedBy: read.referencedBy,
    },
    app.collections,
  ).map((tagged) => collectionCacheTag(tagged.name))
}

async function cachedRead(
  appId: string,
  name: string,
  method: Method,
  args: object,
) {
  'use cache'
  const app = appById(appId)
  const collection = collectionOf(app, name)
  cacheTag(...readTags(app, collection, args))
  const result = await readPublished<unknown>(`collection "${name}"`, () => {
    const client = createCollectionClient(collection, publishedContentSource, {
      collections: app.collections,
    })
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

/** Cached pages of several queries of the app's collections, read in one request per set of read fields; a batch the CMS could not answer is cached briefly, and failures carry only their message. */
export async function cachedCollectionQueries(
  appId: string,
  queries: readonly CollectionQuery[],
): Promise<PromiseSettledResult<Page<unknown>>[]> {
  'use cache'
  const app = appById(appId)
  cacheTag(
    ...new Set(
      queries.flatMap((query) =>
        readTags(app, collectionOf(app, query.collection), query),
      ),
    ),
  )
  const settled = await createCollectionBatchReader(
    publishedContentSource,
    app.collections,
  )(queries)
  if (
    settled.some(
      (result) =>
        result.status === 'rejected' && isTransientRequestError(result.reason),
    )
  ) {
    cacheLife('cms-unreachable')
  }
  return settled.map((result) =>
    result.status === 'fulfilled'
      ? result
      : { status: 'rejected', reason: failureMessage(result.reason) },
  )
}

/** How the app shapes item data like component props, reporting failures as degraded `scope`; read on use, since resolvers are made before the app registers. */
export function propsConfigOf(
  appId: string,
  scope: string,
): PropsResolverConfig {
  return {
    resolve: (requests) => appById(appId).resolve(requests),
    get resolveDocumentHref() {
      return appById(appId).resolveDocumentHref
    },
    onFailures: (failures) => reportDegraded(appId, scope, failures),
  }
}

async function resolveItems<
  C extends CollectionSchema,
  I extends { id: string; data: object },
  R extends string,
>(
  appId: string,
  collection: C,
  items: readonly I[],
  paths: readonly R[] | undefined,
) {
  const resolved = await resolveCollectionItems(
    collection,
    items,
    paths,
    propsConfigOf(appId, `items of collection "${collection.name}"`),
  )
  return resolved as unknown as ItemWithProps<C, I, R>[]
}

/** Cached reads of one collection's live items; a publish (or, without a publish flow, any save) of the collection refreshes them. */
export function cachedCollection<C extends CollectionSchema>(
  appId: string,
  collection: C,
) {
  const find: CollectionFind<C> = <
    K extends CollectionFieldKey<C>,
    E extends ExpandPath<C, K>,
    const R extends Record<string, ReferrersEntry>,
  >(
    args: CollectionFindArgs<C, K, E, R> = {},
  ) =>
    cachedRead(appId, collection.name, 'find', {
      ...args,
      expand: expandPaths(collection, args.expand ?? []),
      referencedBy: referrerNames(args.referencedBy),
    }) as Promise<Page<WithReferrers<ExpandedItem<C, K, E>, R>>>
  return {
    collection,
    find,
    count: (args: CollectionCountArgs<C> = {}) =>
      cachedRead(appId, collection.name, 'count', args) as Promise<number>,
    ...collectionReads(find),
    /** The items with their data, or only the fields along `paths`, shaped like component props under `props` of the item holding them (`author.avatar` on the expanded author), in one request per resolver; call it in the cached function that reads them. */
    resolve: <
      I extends { id: string; data: object },
      const R extends ItemResolvePath<C, I> = ItemResolvePath<C, I> &
        keyof I['data'],
    >(
      items: readonly I[],
      paths?: readonly R[],
    ) => resolveItems(appId, collection, items, paths),
  }
}

export type CachedCollection<C extends CollectionSchema> = ReturnType<
  typeof cachedCollection<C>
>
