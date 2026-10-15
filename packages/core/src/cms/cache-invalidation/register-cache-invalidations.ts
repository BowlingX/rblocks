import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { chunk } from 'es-toolkit'

import type {
  ContentCollectionChangedSubscription as CollectionChangedSubscription,
  DocumentVariantChangedSubscription,
} from '#gql/graphql.js'

import { ContentCollectionChangedSubscription as CollectionDoc } from '#content/collections/operations.js'
import { ContentDocumentIndexChangedSubscription as DocumentIndexDoc } from '#content/documents/operations.js'
import { AssetRecordChangedSubscription as AssetDoc } from '#fields/asset/operations.js'

import {
  DocumentVariantChangedSubscription as VariantDoc,
  ContentPublishingAssetsQuery as PublishingDoc,
} from '../document-variants/operations.js'
import { executeGraphQL } from '../execute-graphql.js'
import { PublishChangedSubscription as PublishDoc } from '../publish/operations.js'
import {
  createServiceTokenClient,
  createSubscriber,
  deriveWsEndpoint,
  hydratePublish,
  isFinishedPublish,
  type HydratedPublish,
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
  const invalidateTags = makePostInvalidator(
    options.revalidateUrl,
    options.revalidateSecret,
  )

  const tokenClient = createServiceTokenClient({
    authUrl: options.authUrl,
    graphqlUrl: options.graphqlUrl,
    clientId: options.clientId,
    clientSecret: options.clientSecret,
    resource: options.resource,
  })

  const subscriber = createSubscriber({
    wsEndpoint: deriveWsEndpoint(options.graphqlUrl),
    tokenClient,
    name: 'cache-invalidation',
  })
  const listen = <TData, TVars>(
    document: TypedDocumentNode<TData, TVars>,
    label: string,
    next: (data: TData) => void,
  ) =>
    subscriber.subscribe(document, {} as TVars, {
      next,
      error: (err) => {
        console.error(`[rblocks] ${label} subscription error:`, err)
      },
    })

  const ctx: HandleContext = {
    graphqlUrl: options.graphqlUrl,
    tokenClient,
    invalidateTags,
  }
  const tagQueue = createRetryQueue(invalidateTags, 'revalidate tags')
  const assetQueue = createRetryQueue(
    (assetIds) => handleAssetsChanged(assetIds, ctx),
    'revalidate changed assets',
  )
  const publishQueue = createRetryQueue(
    async (publishIds) => {
      await Promise.all(publishIds.map((id) => handlePublishApplied(id, ctx)))
    },
    'revalidate publishes',
    PUBLISH_BATCH_SIZE,
  )
  const queued = { invalidateTags: queueInvalidation(tagQueue) }

  const stops = [
    listen(PublishDoc, 'publishChanged', (data) => {
      const publish = data.publishChanged?.publish
      if (publish && isFinishedPublish(publish.status)) {
        publishQueue.add([publish.rowId])
      }
    }),
    listen(VariantDoc, 'documentVariantChanged', (data) => {
      const payload = data.documentVariantChanged
      if (payload) void handleVariantChanged(payload, queued)
    }),
    listen(AssetDoc, 'assetChanged', (data) => {
      if (data.assetChanged) assetQueue.add(changedAssetIds(data.assetChanged))
    }),
    listen(DocumentIndexDoc, 'documentIndexChanged', () => {
      tagQueue.add([documentsCacheTag()])
    }),
    listen(CollectionDoc, 'collectionChanged', (data) => {
      const payload = data.collectionChanged
      if (payload) void handleCollectionChanged(payload, queued)
    }),
  ]

  return {
    async [Symbol.asyncDispose]() {
      for (const stop of stops) stop()
      for (const queue of [tagQueue, assetQueue, publishQueue]) queue.stop()
      await subscriber[Symbol.asyncDispose]()
    },
  }
}

function collectionChangedTags(
  name: string,
  itemIds: readonly string[] | null | undefined,
) {
  return [
    collectionCacheTag(name),
    ...(itemIds
      ? itemIds.map((id) => collectionItemCacheTag(id))
      : [collectionItemsCacheTag(name)]),
  ]
}

export async function handleCollectionChanged(
  payload: NonNullable<CollectionChangedSubscription['collectionChanged']>,
  ctx: Pick<HandleContext, 'invalidateTags'>,
) {
  const name = payload.collection?.name
  if (name)
    await ctx.invalidateTags(collectionChangedTags(name, payload.itemIds))
}

type TaggedVariant = Pick<
  NonNullable<
    NonNullable<
      DocumentVariantChangedSubscription['documentVariantChanged']
    >['variant']
  >,
  'rowId' | 'affectedSlugPaths' | 'affectedSymbolId'
>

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

export async function handleVariantChanged(
  payload: NonNullable<
    DocumentVariantChangedSubscription['documentVariantChanged']
  >,
  ctx: Pick<HandleContext, 'invalidateTags'>,
): Promise<void> {
  if (payload.variant) {
    await ctx.invalidateTags(variantTags(payload.variant))
  } else if (payload.id) {
    await ctx.invalidateTags([variantCacheTag(payload.id), documentsCacheTag()])
  }
}

const CHANGE_WINDOW_MS = 250
const RETRY_MS = 5000
const RETRIES = 3
const BATCH_SIZE = 500
const PUBLISH_BATCH_SIZE = 8

/** A revalidate response the route will answer the same way on every retry. */
export class RevalidateError extends Error {
  constructor(readonly status: number) {
    super(`revalidate POST failed with HTTP ${status}`)
    this.name = 'RevalidateError'
  }

  get permanent() {
    return this.status >= 400 && this.status < 500 && this.status !== 429
  }
}

/**
 * Collects keys for `flush` within one window. A failed batch is retried a few times, so a
 * restarting web server does not leave pages stale; a permanent failure is logged and dropped.
 */
export function createRetryQueue(
  flush: (keys: string[]) => Promise<void>,
  label: string,
  batchSize = BATCH_SIZE,
) {
  const failuresByKey = new Map<string, number>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false

  function schedule(delay: number) {
    if (!stopped && failuresByKey.size > 0) timer ??= setTimeout(run, delay)
  }

  function retry(batch: [string, number][], err: unknown) {
    if (err instanceof RevalidateError && err.permanent) {
      console.error(`[rblocks] failed to ${label}, giving up:`, err)
      schedule(CHANGE_WINDOW_MS)
      return
    }
    console.error(`[rblocks] failed to ${label}:`, err)
    for (const [key, failures] of batch) {
      if (failures < RETRIES && !failuresByKey.has(key)) {
        failuresByKey.set(key, failures + 1)
      }
    }
    schedule(RETRY_MS)
  }

  async function run() {
    timer = undefined
    const batch = [...failuresByKey].slice(0, batchSize)
    for (const [key] of batch) failuresByKey.delete(key)
    try {
      await flush(batch.map(([key]) => key))
      schedule(CHANGE_WINDOW_MS)
    } catch (err) {
      retry(batch, err)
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

function queueInvalidation(queue: ReturnType<typeof createRetryQueue>) {
  return (tags: string[]) => {
    queue.add(tags)
    return Promise.resolve()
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
  options: { endpoint: string; accessToken: string },
): Promise<{ variants: TaggedVariant[]; collections: string[] }> {
  const { variantsPublishingAssets, collectionsPublishingAssets } =
    await executeGraphQL(
      PublishingDoc,
      { assetIds },
      { endpoint: options.endpoint, authToken: options.accessToken },
    )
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

/** Rejects when the lookup fails, so the queue can retry the batch. */
export async function handleAssetsChanged(
  assetIds: string[],
  ctx: HandleContext,
): Promise<void> {
  const accessToken = await ctx.tokenClient.getAccessToken()
  const { variants, collections } = await (
    ctx.publishingContent ?? fetchPublishingContent
  )(assetIds, { endpoint: ctx.graphqlUrl, accessToken })
  const tags = [
    ...variants.flatMap((variant) => variantTags(variant)),
    ...collections.flatMap((name) => collectionChangedTags(name, null)),
  ]
  await ctx.invalidateTags([...new Set(tags)])
}

export interface HandleContext {
  graphqlUrl: string
  tokenClient: { getAccessToken(): Promise<string> }
  invalidateTags: (tags: string[]) => Promise<void>
  hydrate?: typeof hydratePublish
  publishingContent?: typeof fetchPublishingContent
}

/** Rejects when hydration or the POST fails, so the queue can retry the publish. */
export async function handlePublishApplied(
  publishId: string,
  ctx: HandleContext,
): Promise<void> {
  const token = await ctx.tokenClient.getAccessToken()
  const hydrated = await (ctx.hydrate ?? hydratePublish)(publishId, {
    endpoint: ctx.graphqlUrl,
    accessToken: token,
  })
  if (hydrated) await ctx.invalidateTags(publishTags(hydrated))
}

function publishTags(hydrated: HydratedPublish) {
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

export function makePostInvalidator(
  url: string,
  secret: string,
): (tags: string[]) => Promise<void> {
  async function post(tags: string[]) {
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
  return async (tags) => {
    await Promise.all(
      chunk(tags, MAX_REVALIDATE_TAGS).map((batch) => post(batch)),
    )
  }
}
