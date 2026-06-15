import type {
  DocumentVariantChangedSubscription,
  DocumentVariantChangedSubscriptionVariables,
  PublishChangedSubscription,
  PublishChangedSubscriptionVariables,
} from '#gql/graphql.js'

import { DocumentVariantChangedSubscription as VariantDoc } from '../document-variants/operations.js'
import { PublishChangedSubscription as PublishDoc } from '../publish/operations.js'
import {
  createServiceTokenClient,
  createSubscriber,
  hydratePublish,
} from '../publish/subscribe/index.js'
import {
  documentCacheTag,
  pageCacheTag,
  symbolCacheTag,
  variantCacheTag,
} from '../static/cache.js'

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

  // One token client + one WS shared between both subscriptions.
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
      if (!publish || publish.status !== 'applied') return
      void handlePublishApplied(publish.rowId, {
        graphqlUrl: options.graphqlUrl,
        tokenClient,
        invalidateTags,
      })
    },
    error: (err) => {
      console.error('[blocks] publishChanged subscription error:', err)
    },
    complete: () => {},
  })

  const unsubVariant = subscriber.subscribe<
    DocumentVariantChangedSubscription,
    DocumentVariantChangedSubscriptionVariables
  >(VariantDoc, {} as DocumentVariantChangedSubscriptionVariables, {
    next: (data) => {
      const variant = data.documentVariantChanged?.variant
      const tags: string[] = []
      if (variant?.rowId) tags.push(variantCacheTag(variant.rowId))
      if (variant?.documentId) tags.push(documentCacheTag(variant.documentId))
      void invalidateTags(tags)
    },
    error: (err) => {
      console.error('[blocks] documentVariantChanged subscription error:', err)
    },
    complete: () => {},
  })

  return {
    async [Symbol.asyncDispose]() {
      unsubPublish()
      unsubVariant()
      await subscriber[Symbol.asyncDispose]()
    },
  }
}

interface HandleContext {
  graphqlUrl: string
  tokenClient: { getAccessToken(): Promise<string> }
  invalidateTags: (tags: string[]) => Promise<void>
}

async function handlePublishApplied(
  publishId: string,
  ctx: HandleContext,
): Promise<void> {
  try {
    const token = await ctx.tokenClient.getAccessToken()
    const hydrated = await hydratePublish(publishId, {
      endpoint: ctx.graphqlUrl,
      accessToken: token,
    })
    if (!hydrated) return
    await ctx.invalidateTags([
      ...hydrated.affectedSlugs.map(pageCacheTag),
      ...hydrated.affectedVariantIds.map(variantCacheTag),
      ...hydrated.affectedSymbolIds.map(symbolCacheTag),
    ])
  } catch (err) {
    console.error('[blocks] failed to hydrate publish', publishId, err)
  }
}

function makePostInvalidator(
  url: string,
  secret: string,
): (tags: string[]) => Promise<void> {
  return async (tags) => {
    if (tags.length === 0) return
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
        '[blocks] revalidate POST failed',
        res.status,
        await res.text().catch(() => ''),
      )
    }
  }
}

function deriveWsEndpoint(graphqlUrl: string): string {
  const url = new URL(graphqlUrl)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}
