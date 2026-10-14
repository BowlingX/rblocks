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
  collectionItemCacheTag,
  collectionItemsCacheTag,
  type CollectionItem,
  type ExpandedItem,
  type ExpandInput,
  type ExpandEntry,
  expandPaths,
  type ItemResolvePath,
  type ItemWithProps,
  type Page,
  type ReferrersEntry,
  type WithReferrers,
  collectionReads,
  createCollectionBatchReader,
  createCollectionClient,
  identifiesItem,
  itemTagIds,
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

function readTags(
  app: App,
  collection: CollectionSchema,
  read: {
    expand?: readonly ExpandInput[]
    where?: object | null
    referencedBy?: Readonly<Record<string, ReferrersEntry>>
  },
) {
  return readCollections(
    collection,
    {
      expand: expandPaths(collection, read.expand ?? []),
      subtrees: withinKeys(read.where),
      referencedBy: read.referencedBy,
    },
    app.collections,
  ).map((tagged) => collectionCacheTag(tagged.name))
}

type FindRead = Parameters<typeof readTags>[2] & { search?: string }

const NEXT_CACHE_TAGS_MAX = 128

/** Item tags when `read` names one item and found it, so changes to other items keep it; the collection tags otherwise, also when the item tags would pass the tags Next keeps per entry. */
function findTags(
  app: App,
  collection: CollectionSchema,
  read: FindRead,
  page: Page<CollectionItem<CollectionSchema>>,
) {
  if (page.items.length === 0 || !identifiesItem(collection, read)) {
    return readTags(app, collection, read)
  }
  const expand = expandPaths(collection, read.expand ?? [])
  const referrers = Object.values(read.referencedBy ?? {})
  const tags = new Set([
    ...readCollections(collection, { expand }).map((tagged) =>
      collectionItemsCacheTag(tagged.name),
    ),
    ...referrers.map(({ collection: referrer }) =>
      collectionCacheTag(
        typeof referrer === 'string' ? referrer : referrer.name,
      ),
    ),
    ...(referrers.some(({ within }) => within)
      ? [collectionCacheTag(collection.name)]
      : []),
    ...itemTagIds(collection, page.items, expand).map((id) =>
      collectionItemCacheTag(id),
    ),
  ])
  return tags.size > NEXT_CACHE_TAGS_MAX
    ? readTags(app, collection, read)
    : [...tags]
}

async function cachedRead(
  appId: string,
  name: string,
  method: Method,
  args: FindRead,
) {
  'use cache'
  const app = appById(appId)
  const collection = collectionOf(app, name)
  const result = await readPublished<unknown>(`collection "${name}"`, () => {
    const client = createCollectionClient(collection, publishedContentSource, {
      collections: app.collections,
    })
    return method === 'find'
      ? client.find(args as CollectionFindArgs<CollectionSchema>)
      : client.count(args as CollectionCountArgs<CollectionSchema>)
  })
  if (result === CMS_UNREACHABLE) {
    cacheTag(...readTags(app, collection, args))
    cacheLife('cms-unreachable')
    return UNREACHABLE[method]
  }
  cacheTag(
    ...(method === 'find'
      ? findTags(
          app,
          collection,
          args,
          result as Page<CollectionItem<CollectionSchema>>,
        )
      : readTags(app, collection, args)),
  )
  return result
}

/** Cached pages of several queries in one request; unanswered batches are cached briefly. */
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

/** Cached live reads of one collection, refreshed by its publishes or, without a publish flow, its saves. */
export function cachedCollection<C extends CollectionSchema>(
  appId: string,
  collection: C,
) {
  const find: CollectionFind<C> = <
    K extends CollectionFieldKey<C>,
    const E extends ExpandEntry<C, K>,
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
    /** The items with their fields, or those along `paths`, shaped like component props under `props`; call it in the cached function that reads them. */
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
