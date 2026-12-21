import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { chunk } from 'es-toolkit'

import type {
  CacheChangesSinceQuery,
  DocumentVariantChangedSubscription,
} from '#gql/graphql.js'

import { ContentCollectionChangedSubscription as CollectionDoc } from '#content/collections/operations.js'
import { ContentDocumentIndexChangedSubscription as DocumentIndexDoc } from '#content/documents/operations.js'
import { AssetRecordChangedSubscription as AssetDoc } from '#fields/asset/operations.js'
import { logger } from '#logger'
import { withRootSpan } from '#observability'
import { LRUMap } from '#utils/lru-map.js'
import { isTransientRequestError } from '#utils/request-errors.js'

import {
  DocumentVariantChangedSubscription as VariantDoc,
  ContentPublishingAssetsQuery as PublishingDoc,
} from '../document-variants/operations.js'
import { executeGraphQL, GraphQLRequestError } from '../execute-graphql.js'
import { PublishChangedSubscription as PublishDoc } from '../publish/operations.js'
import {
  createServiceTokenClient,
  createSubscriber,
  deriveWsEndpoint,
  hydratePublish,
  isFinishedPublish,
  publishesFinishedSince,
  type HydratedPublish,
  type HydratePublishOptions,
  type Subscriber,
} from '../publish/subscribe/index.js'
import {
  ancestorSlugPaths,
  collectionCacheTag,
  collectionItemCacheTag,
  collectionItemsCacheTag,
  documentsCacheTag,
  pageCacheTag,
  subtreeCacheTag,
  symbolCacheTag,
  symbolSlugCacheTag,
  variantCacheTag,
} from '../static/cache.js'
import { CacheChangesSinceQuery as CacheChangesDoc } from './operations.js'
import { MAX_REVALIDATE_TAGS } from './revalidate-route.js'

export interface CacheInvalidationOptions {
  graphqlUrl: string
  authUrl: string
  clientId: string
  clientSecret: string
  /** OAuth audience. Defaults to `new URL(graphqlUrl).origin`. */
  resource?: string
  /** Loopback revalidate route URL (POSTed `{ tags: string[] }`). */
  revalidateUrl: string
  revalidateSecret: string
}

export function registerCacheInvalidations(
  options: CacheInvalidationOptions,
): AsyncDisposable {
  const tokenClient = createServiceTokenClient(options)
  const queues = createInvalidationQueues({
    graphqlUrl: options.graphqlUrl,
    tokenClient,
    invalidateTags: makePostInvalidator(
      options.revalidateUrl,
      options.revalidateSecret,
    ),
  })
  const { tagQueue, assetQueue, publishQueue, replayQueue, changeReplayQueue } =
    queues
  const replay = (missed: string[]) => {
    replayQueue.add(missed)
    changeReplayQueue.add(missed)
  }
  const subscriber = createSubscriber({
    wsEndpoint: deriveWsEndpoint(options.graphqlUrl),
    tokenClient,
    name: 'cache-invalidation',
    onReconnect: (missedSince) => {
      const since = missedSince.getTime() - CLOCK_SKEW_MS
      const missed = [new Date(since).toISOString()]
      replay(missed)
      setTimeout(replay, REPLAY_AGAIN_MS, missed).unref()
    },
  })

  const stops = [
    listen(subscriber, PublishDoc, 'publishChanged', (data) => {
      const publish = data.publishChanged?.publish
      if (publish && isFinishedPublish(publish.status)) {
        publishQueue.add([publish.rowId])
      }
    }),
    listen(subscriber, VariantDoc, 'documentVariantChanged', (data) => {
      tagQueue.add(variantChangedTags(data.documentVariantChanged))
    }),
    listen(subscriber, AssetDoc, 'assetChanged', (data) => {
      if (data.assetChanged) assetQueue.add(changedAssetIds(data.assetChanged))
    }),
    listen(subscriber, DocumentIndexDoc, 'documentIndexChanged', () => {
      tagQueue.add([documentsCacheTag()])
    }),
    listen(subscriber, CollectionDoc, 'collectionChanged', (data) => {
      tagQueue.add(collectionChangedTags(data.collectionChanged))
    }),
  ]

  return {
    async [Symbol.asyncDispose]() {
      for (const stop of stops) stop()
      for (const queue of Object.values(queues)) queue.stop()
      await subscriber[Symbol.asyncDispose]()
    },
  }
}

function listen<TData, TVars>(
  subscriber: Subscriber,
  document: TypedDocumentNode<TData, TVars>,
  label: string,
  next: (data: TData) => void,
) {
  return subscriber.subscribe(document, {} as TVars, {
    next,
    error: (err) => {
      logger.error({ err, subscription: label }, 'Cache subscription failed')
    },
  })
}

interface InvalidationContext {
  graphqlUrl: string
  tokenClient: HydratePublishOptions['tokens']
  invalidateTags: (tags: string[]) => Promise<void>
  hydrate?: typeof hydratePublish
  publishingContent?: typeof fetchPublishingContent
  finishedSince?: typeof publishesFinishedSince
  changesSince?: typeof cacheChangesSince
}

function traceReplay(
  missed: 'publishes' | 'changes',
  sinces: string[],
  replay: (since: Date) => Promise<number>,
) {
  const since = new Date(sinces.toSorted()[0]!)
  const attributes = {
    'rblocks.cache.replay.missed': missed,
    'rblocks.cache.replay.since': since.toISOString(),
  }
  return withRootSpan('rblocks.cache.replay', attributes, async (span) => {
    span.setAttribute('rblocks.cache.replay.count', await replay(since))
  })
}

/** Publishes, asset changes and missed changes turn into tags in their own queues; only the tag queue POSTs them. */
export function createInvalidationQueues(ctx: InvalidationContext) {
  const tagQueue = createRetryQueue(ctx.invalidateTags, 'revalidate tags', {
    groupSize: MAX_REVALIDATE_TAGS,
  })
  const hydrated = new LRUMap<string, true>(RECENT_PUBLISHES)
  const publishQueue = createRetryQueue(
    async (publishIds) => {
      const tags = await Promise.all(
        publishIds.map((id) => publishAppliedTags(id, ctx)),
      )
      for (const id of publishIds) hydrated.set(id, true)
      tagQueue.add(tags.flat())
    },
    'hydrate publishes',
    { batchSize: PUBLISH_BATCH_SIZE, groupSize: 1 },
  )
  const assetQueue = createRetryQueue(async (assetIds) => {
    tagQueue.add(await assetsChangedTags(assetIds, ctx))
  }, 'look up changed assets')
  return {
    tagQueue,
    assetQueue,
    publishQueue,
    replayQueue: createRetryQueue(
      (sinces) =>
        traceReplay('publishes', sinces, async (since) => {
          const finished = ctx.finishedSince ?? publishesFinishedSince
          const missed = await finished(since, lookupOptions(ctx))
          publishQueue.add(missed.filter((id) => !hydrated.has(id)))
          return missed.length
        }),
      'replay missed publishes',
    ),
    changeReplayQueue: createRetryQueue(
      (sinces) =>
        traceReplay('changes', sinces, async (since) => {
          const changesSince = ctx.changesSince ?? cacheChangesSince
          const changes = await changesSince(since, lookupOptions(ctx))
          for (const change of changes) {
            if (change.topic === 'asset:published') {
              assetQueue.add(
                changedAssetIds({ event: change.event, id: change.subjectId }),
              )
            } else {
              tagQueue.add(cacheChangeTags(change))
            }
          }
          return changes.length
        }),
      'replay missed changes',
    ),
  }
}

export type CacheChange = NonNullable<
  NonNullable<CacheChangesSinceQuery['cacheChangesSinceList']>[number]
>

async function cacheChangesSince(since: Date, options: HydratePublishOptions) {
  const { cacheChangesSinceList } = await executeGraphQL(
    CacheChangesDoc,
    { since: since.toISOString() },
    options,
  )
  return (cacheChangesSinceList ?? []).filter((change) => change !== null)
}

function cacheChangeTags(change: CacheChange) {
  switch (change.topic) {
    case 'document_variant:all': {
      return variantChangedTags({
        id: change.subjectId,
        variant: change.variant,
      })
    }
    case 'document_index:changed': {
      return [documentsCacheTag()]
    }
    case 'collection:changed': {
      return collectionChangedTags(change)
    }
    default: {
      return []
    }
  }
}

function collectionTags(
  name: string,
  itemIds: readonly (string | null)[] | null | undefined,
) {
  return [
    collectionCacheTag(name),
    ...(itemIds
      ? itemIds.flatMap((id) => (id ? [collectionItemCacheTag(id)] : []))
      : [collectionItemsCacheTag(name)]),
  ]
}

interface CollectionChange {
  event: string
  collection: { name: string } | null
  itemIds: readonly (string | null)[] | null
}

export function collectionChangedTags(
  payload: CollectionChange | null | undefined,
) {
  const name = payload?.collection?.name
  return name && payload?.event !== 'draft'
    ? collectionTags(name, payload?.itemIds)
    : []
}

type TaggedVariant = Pick<
  NonNullable<
    NonNullable<
      DocumentVariantChangedSubscription['documentVariantChanged']
    >['variant']
  >,
  'rowId' | 'affectedSlugPaths' | 'affectedSymbolId'
>

interface VariantChange {
  id: string | null
  variant: TaggedVariant | null
}

function variantTags(variant: TaggedVariant) {
  const pages = (variant.affectedSlugPaths ?? []).flatMap((slug) =>
    slug == null ? [] : [pageCacheTag(slug)],
  )
  return [
    variantCacheTag(variant.rowId),
    ...pages,
    ...(pages.length > 0 ? [documentsCacheTag()] : []),
    ...(variant.affectedSymbolId
      ? [symbolCacheTag(variant.affectedSymbolId)]
      : []),
  ]
}

export function variantChangedTags(payload: VariantChange | null | undefined) {
  if (payload?.variant) return variantTags(payload.variant)
  return payload?.id ? [variantCacheTag(payload.id), documentsCacheTag()] : []
}

const CHANGE_WINDOW_MS = 250
const RETRY_MS = 5000
const RETRIES = 3
const BATCH_SIZE = 500
const PUBLISH_BATCH_SIZE = 8
const CLOCK_SKEW_MS = 60_000
/** After a restart, the backend can take half a minute to listen for changes again; a second replay finds those the first came too early for. */
const REPLAY_AGAIN_MS = 60_000
const RECENT_PUBLISHES = 500

export class RevalidateError extends Error {
  constructor(readonly status: number) {
    super(`revalidate POST failed with HTTP ${status}`)
    this.name = 'RevalidateError'
  }
}

/** Whether a retry would fail the same way: a 4xx POST other than 429, or a GraphQL answer other than a 5xx. */
function isPermanentFailure(err: unknown) {
  if (err instanceof RevalidateError) {
    return err.status >= 400 && err.status < 500 && err.status !== 429
  }
  return err instanceof GraphQLRequestError && !isTransientRequestError(err)
}

interface RetryQueueOptions {
  /** Keys taken per run. */
  batchSize?: number
  /** Keys per `flush` call; a failed group is retried without the groups that went through. */
  groupSize?: number
}

/**
 * Collects keys for `flush` within one window. A failed group is retried a few times, so a
 * restarting web server does not leave pages stale; a permanent failure is logged and dropped.
 */
export function createRetryQueue(
  flush: (keys: string[]) => Promise<void>,
  label: string,
  { batchSize = BATCH_SIZE, groupSize = batchSize }: RetryQueueOptions = {},
) {
  const failuresByKey = new Map<string, number>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false

  function schedule(delay: number) {
    if (!stopped && failuresByKey.size > 0) timer ??= setTimeout(run, delay)
  }

  function requeue(group: [string, number][], err: unknown) {
    if (isPermanentFailure(err)) {
      logger.error(
        { err, operation: label },
        'Cache invalidation failed permanently',
      )
      return false
    }
    logger.warn(
      { err, operation: label },
      'Cache invalidation failed; retrying',
    )
    for (const [key, failures] of group) {
      if (failures < RETRIES && !failuresByKey.has(key)) {
        failuresByKey.set(key, failures + 1)
      }
    }
    return true
  }

  async function flushGroup(group: [string, number][]) {
    try {
      await flush(group.map(([key]) => key))
      return false
    } catch (err) {
      return requeue(group, err)
    }
  }

  async function run() {
    timer = undefined
    const batch = [...failuresByKey].slice(0, batchSize)
    for (const [key] of batch) failuresByKey.delete(key)
    const requeued = await Promise.all(
      chunk(batch, groupSize).map((group) => flushGroup(group)),
    )
    if (requeued.includes(true)) {
      clearTimeout(timer)
      timer = undefined
      schedule(RETRY_MS)
    } else {
      schedule(CHANGE_WINDOW_MS)
    }
  }

  return {
    add(keys: readonly string[]) {
      for (const key of keys) failuresByKey.set(key, 0)
      schedule(CHANGE_WINDOW_MS)
    },
    stop() {
      stopped = true
      clearTimeout(timer)
    },
  }
}

/** A newly created asset is in no published content yet. */
export function changedAssetIds(change: {
  event?: string | null
  id?: string | null
}) {
  return change.id && change.event !== 'create' ? [change.id] : []
}

async function fetchPublishingContent(
  assetIds: string[],
  options: HydratePublishOptions,
): Promise<{ variants: TaggedVariant[]; collections: string[] }> {
  const { variantsPublishingAssets, collectionsPublishingAssets } =
    await executeGraphQL(PublishingDoc, { assetIds }, options)
  const variants = variantsPublishingAssets?.nodes
  const collections = collectionsPublishingAssets?.nodes
  if (!variants || !collections) {
    throw new Error('Publishing content request returned no data')
  }
  return {
    variants: variants.filter((node) => node !== null),
    collections: collections.flatMap((node) => (node ? [node.name] : [])),
  }
}

function lookupOptions(ctx: InvalidationContext) {
  return { endpoint: ctx.graphqlUrl, tokens: ctx.tokenClient }
}

async function assetsChangedTags(assetIds: string[], ctx: InvalidationContext) {
  const { variants, collections } = await (
    ctx.publishingContent ?? fetchPublishingContent
  )(assetIds, lookupOptions(ctx))
  return [
    ...variants.flatMap((variant) => variantTags(variant)),
    ...collections.flatMap((name) => collectionTags(name, null)),
  ]
}

async function publishAppliedTags(publishId: string, ctx: InvalidationContext) {
  const hydrated = await (ctx.hydrate ?? hydratePublish)(
    publishId,
    lookupOptions(ctx),
  )
  return hydrated ? publishTags(hydrated) : []
}

export function publishTags(hydrated: HydratedPublish) {
  const subtrees = new Set(hydrated.affectedSubtreeSlugs)
  const outsideSubtrees = (slug: string) =>
    !ancestorSlugPaths(slug).some((path) => subtrees.has(path))
  return [
    ...hydrated.affectedSlugs
      .filter((slug) => outsideSubtrees(slug))
      .map((slug) => pageCacheTag(slug)),
    ...hydrated.affectedSubtreeSlugs
      .filter((slug) => outsideSubtrees(slug))
      .map((slug) => subtreeCacheTag(slug)),
    ...hydrated.affectedVariantIds.map(variantCacheTag),
    ...hydrated.affectedSymbolIds.map(symbolCacheTag),
    ...hydrated.affectedSymbolSlugs.map((slug) => symbolSlugCacheTag(slug)),
    ...hydrated.affectedCollections.map(collectionCacheTag),
    ...hydrated.affectedCollectionItemIds.map(collectionItemCacheTag),
    ...hydrated.affectedBulkCollections.map(collectionItemsCacheTag),
    ...(hydrated.documentsChanged ? [documentsCacheTag()] : []),
  ]
}

export function makePostInvalidator(url: string, secret: string) {
  return async (tags: string[]) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ tags }),
    })
    if (!res.ok) throw new RevalidateError(res.status)
  }
}
