import { chunk } from 'es-toolkit'

import type {
  AssetRecordChangedSubscription,
  AssetRecordChangedSubscriptionVariables,
  DocumentVariantChangedSubscription,
  DocumentVariantChangedSubscriptionVariables,
  PublishChangedSubscription,
  PublishChangedSubscriptionVariables,
} from '#gql/graphql.js'

import { ContentCollectionChangedSubscription as CollectionDoc } from '#content/collections/operations.js'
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
  hydratePublish,
  isFinishedPublish,
  type HydratedPublish,
} from '../publish/subscribe/index.js'
import {
  ancestorSlugPaths,
  collectionCacheTag,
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

  const unsubPublish = subscriber.subscribe<
    PublishChangedSubscription,
    PublishChangedSubscriptionVariables
  >(PublishDoc, {} as PublishChangedSubscriptionVariables, {
    next: (data) => {
      const publish = data.publishChanged?.publish
      if (!publish || !isFinishedPublish(publish.status)) return
      void handlePublishApplied(publish.rowId, {
        graphqlUrl: options.graphqlUrl,
        tokenClient,
        invalidateTags,
      })
    },
    error: (err) => {
      console.error('[rblocks] publishChanged subscription error:', err)
    },
    complete: () => {},
  })

  const unsubVariant = subscriber.subscribe<
    DocumentVariantChangedSubscription,
    DocumentVariantChangedSubscriptionVariables
  >(VariantDoc, {} as DocumentVariantChangedSubscriptionVariables, {
    next: (data) => {
      const payload = data.documentVariantChanged
      if (!payload) return
      void handleVariantChanged(payload, { invalidateTags })
    },
    error: (err) => {
      console.error('[rblocks] documentVariantChanged subscription error:', err)
    },
    complete: () => {},
  })

  const assetQueue = createAssetChangeQueue((assetIds) =>
    handleAssetsChanged(assetIds, {
      graphqlUrl: options.graphqlUrl,
      tokenClient,
      invalidateTags,
    }),
  )

  const unsubAsset = subscriber.subscribe<
    AssetRecordChangedSubscription,
    AssetRecordChangedSubscriptionVariables
  >(AssetDoc, {} as AssetRecordChangedSubscriptionVariables, {
    next: (data) => {
      if (data.assetChanged) assetQueue.add(data.assetChanged)
    },
    error: (err) => {
      console.error('[rblocks] assetChanged subscription error:', err)
    },
    complete: () => {},
  })

  const unsubCollection = subscriber.subscribe(
    CollectionDoc,
    {},
    {
      next: (data) => {
        const name = data.collectionChanged?.collection?.name
        if (!name) return
        invalidateTags([collectionCacheTag(name)]).catch((err: unknown) => {
          console.error('[rblocks] failed to revalidate a collection:', err)
        })
      },
      error: (err) => {
        console.error('[rblocks] collectionChanged subscription error:', err)
      },
      complete: () => {},
    },
  )

  return {
    async [Symbol.asyncDispose]() {
      unsubPublish()
      unsubVariant()
      unsubAsset()
      unsubCollection()
      assetQueue.stop()
      await subscriber[Symbol.asyncDispose]()
    },
  }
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
  const tags = [variantCacheTag(variant.rowId)]
  for (const slug of variant.affectedSlugPaths ?? []) {
    if (slug != null) tags.push(pageCacheTag(slug))
  }
  if (variant.affectedSymbolId) {
    tags.push(symbolCacheTag(variant.affectedSymbolId))
  }
  return tags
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
    await ctx.invalidateTags([variantCacheTag(payload.id)])
  }
}

const ASSET_CHANGE_WINDOW_MS = 250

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

/** The variants and collections whose live content places any of the assets. */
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
    ...collections.map((name) => collectionCacheTag(name)),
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

function deriveWsEndpoint(graphqlUrl: string): string {
  const url = new URL(graphqlUrl)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}
