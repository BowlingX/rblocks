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
  const assetQueue = createAssetChangeQueue((assetIds) =>
    handleAssetsChanged(assetIds, ctx),
  )
  const variantQueue = createTagQueue(invalidateTags)

  const stops = [
    listen(PublishDoc, 'publishChanged', (data) => {
      const publish = data.publishChanged?.publish
      if (!publish || !isFinishedPublish(publish.status)) return
      void handlePublishApplied(publish.rowId, ctx)
    }),
    listen(VariantDoc, 'documentVariantChanged', (data) => {
      const payload = data.documentVariantChanged
      if (payload) {
        void handleVariantChanged(payload, { invalidateTags: variantQueue.add })
      }
    }),
    listen(AssetDoc, 'assetChanged', (data) => {
      if (data.assetChanged) assetQueue.add(data.assetChanged)
    }),
    listen(DocumentIndexDoc, 'documentIndexChanged', () => {
      invalidateTags([documentsCacheTag()]).catch((err: unknown) => {
        console.error('[rblocks] failed to revalidate document listings:', err)
      })
    }),
    listen(CollectionDoc, 'collectionChanged', (data) => {
      const payload = data.collectionChanged
      if (!payload) return
      handleCollectionChanged(payload, ctx).catch((err: unknown) => {
        console.error('[rblocks] failed to revalidate a collection:', err)
      })
    }),
  ]

  return {
    async [Symbol.asyncDispose]() {
      for (const stop of stops) stop()
      assetQueue.stop()
      variantQueue.stop()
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

const ASSET_CHANGE_WINDOW_MS = 250

export function createTagQueue(invalidate: (tags: string[]) => Promise<void>) {
  const pending = new Set<string>()
  let timer: ReturnType<typeof setTimeout> | undefined
  const flush = () => {
    timer = undefined
    const tags = [...pending]
    pending.clear()
    invalidate(tags).catch((err: unknown) => {
      console.error('[rblocks] failed to revalidate variant changes:', err)
    })
  }
  return {
    add: (tags: readonly string[]) => {
      for (const tag of tags) pending.add(tag)
      timer ??= setTimeout(flush, ASSET_CHANGE_WINDOW_MS)
      return Promise.resolve()
    },
    stop: () => {
      clearTimeout(timer)
    },
  }
}

const ASSET_RETRY_MS = 5000
const ASSET_RETRIES = 3
const ASSET_BATCH_SIZE = 500

export function createAssetChangeQueue(
  flush: (assetIds: string[]) => Promise<void>,
) {
  const failuresById = new Map<string, number>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false

  function schedule(delay: number) {
    if (!stopped && failuresById.size > 0) timer ??= setTimeout(run, delay)
  }

  async function run() {
    timer = undefined
    const batch = [...failuresById].slice(0, ASSET_BATCH_SIZE)
    for (const [id] of batch) failuresById.delete(id)
    try {
      await flush(batch.map(([id]) => id))
      schedule(ASSET_CHANGE_WINDOW_MS)
    } catch (err) {
      console.error('[rblocks] failed to revalidate changed assets:', err)
      for (const [id, failures] of batch) {
        if (failures < ASSET_RETRIES && !failuresById.has(id)) {
          failuresById.set(id, failures + 1)
        }
      }
      schedule(ASSET_RETRY_MS)
    }
  }

  return {
    add(change: { event?: string | null; id?: string | null }) {
      if (!change.id || change.event === 'create') return
      failuresById.set(change.id, 0)
      schedule(ASSET_CHANGE_WINDOW_MS)
    },
    stop() {
      stopped = true
      clearTimeout(timer)
    },
  }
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

export async function handlePublishApplied(
  publishId: string,
  ctx: HandleContext,
): Promise<void> {
  try {
    const token = await ctx.tokenClient.getAccessToken()
    const hydrated = await (ctx.hydrate ?? hydratePublish)(publishId, {
      endpoint: ctx.graphqlUrl,
      accessToken: token,
    })
    if (!hydrated) return
    await ctx.invalidateTags(publishTags(hydrated))
  } catch (err) {
    console.error('[rblocks] failed to hydrate publish', publishId, err)
  }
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
    if (!res.ok) {
      console.error(
        '[rblocks] revalidate POST failed',
        res.status,
        await res.text().catch(() => ''),
      )
    }
  }
  return async (tags) => {
    await Promise.all(
      chunk(tags, MAX_REVALIDATE_TAGS).map((batch) => post(batch)),
    )
  }
}
