import type {
  PublishChangedSubscription,
  PublishChangedSubscriptionVariables,
  PublishStatus,
} from '#gql/graphql.js'

import { PublishChangedSubscription as PublishChangedDoc } from '../operations.js'
import {
  hydratePublish,
  isFinishedPublish,
  type HydratedPublish,
  type PublishId,
} from './hydrate-publish.js'
import {
  createSubscriber,
  type CreateWsClient,
  deriveWsEndpoint,
} from './subscriber.js'
import { createOAuthTokenClient, deriveTokenEndpoint } from './token-client.js'

export interface OnPublishOptions {
  /** OAuth client_id for the machine identity. */
  clientId: string
  /** OAuth client_secret for the machine identity. */
  clientSecret: string
  /**
   * GraphQL endpoint, e.g. `http://localhost:9005/api/graphql`.
   */
  graphqlUrl: string
  /**
   * Base URL of the better-auth instance
   * Example: `http://localhost:9005/api/auth`. The OAuth token endpoint is
   * resolved as `${authUrl}/oauth2/token`.
   */
  authUrl: string
  /**
   * Audience identifier of the resource server (i.e. the GraphQL backend),
   * sent as the `resource` parameter to the token endpoint. Must match one
   * of the server's `resources`.
   * Defaults to the origin of `graphqlUrl`.
   */
  resource?: string
  /** Optional explicit OAuth token endpoint (overrides the `authUrl` derivation). */
  tokenEndpoint?: string
  /** Optional explicit WS endpoint (overrides the `graphqlUrl` derivation). */
  wsEndpoint?: string
  fetchFn?: typeof fetch
  /** Override for tests. */
  createWsClient?: CreateWsClient
}

export interface PublishEvent extends HydratedPublish {
  /** GraphQL publish status; `applied` and `failed` events carry the hydrated sets of every applied op. */
  status: PublishStatus
  /** Subscription event tag (`'created'`, `'updated'`, ...). Forwarded from the server. */
  event: string
}

export type PublishCallback = (event: PublishEvent) => void | Promise<void>

export interface OnPublishHandle extends AsyncDisposable {
  dispose(): Promise<void>
}

export function onPublish(
  callback: PublishCallback,
  options: OnPublishOptions,
): OnPublishHandle {
  const tokenEndpoint =
    options.tokenEndpoint ?? deriveTokenEndpoint(options.authUrl)
  const wsEndpoint = options.wsEndpoint ?? deriveWsEndpoint(options.graphqlUrl)
  const fetchFn = options.fetchFn ?? fetch

  const tokenClient = createOAuthTokenClient({
    endpoint: tokenEndpoint,
    clientId: options.clientId,
    clientSecret: options.clientSecret,
    resource: options.resource ?? new URL(options.graphqlUrl).origin,
    fetchFn,
  })

  const subscriber = createSubscriber({
    wsEndpoint,
    tokenClient,
    createWsClient: options.createWsClient,
  })

  const unsubscribe = subscriber.subscribe<
    PublishChangedSubscription,
    PublishChangedSubscriptionVariables
  >(PublishChangedDoc, {} as PublishChangedSubscriptionVariables, {
    next: (data) => {
      const payload = data.publishChanged
      const publish = payload?.publish
      if (!payload || !publish) return
      void handlePublishChanged(
        callback,
        publish.rowId,
        publish.status,
        payload.event,
        {
          graphqlUrl: options.graphqlUrl,
          tokenClient,
          fetchFn,
        },
      )
    },
    error: (err) => {
      console.error('[rblocks] publish subscription error:', err)
    },
  })

  const dispose = async () => {
    unsubscribe()
    await subscriber.dispose()
  }

  return {
    dispose,
    [Symbol.asyncDispose]: dispose,
  }
}

interface HydrateContext {
  graphqlUrl: string
  tokenClient: { getAccessToken(): Promise<string> }
  fetchFn: typeof fetch
}

const emptyPublishSets = (): Omit<HydratedPublish, 'publishId'> => ({
  affectedSlugs: [],
  affectedSubtreeSlugs: [],
  affectedVariantIds: [],
  affectedSymbolIds: [],
  affectedSymbolSlugs: [],
  affectedCollections: [],
  affectedCollectionItemIds: [],
  affectedBulkCollections: [],
  documentsChanged: false,
})

async function hydrated(
  publishId: PublishId,
  status: PublishStatus,
  ctx: HydrateContext,
) {
  if (!isFinishedPublish(status)) return { publishId, ...emptyPublishSets() }
  try {
    const token = await ctx.tokenClient.getAccessToken()
    return await hydratePublish(publishId, {
      endpoint: ctx.graphqlUrl,
      accessToken: token,
      fetchFn: ctx.fetchFn,
    })
  } catch (err) {
    console.error('[rblocks] failed to hydrate publish', publishId, err)
    return null
  }
}

async function handlePublishChanged(
  callback: PublishCallback,
  publishId: PublishId,
  status: PublishStatus,
  event: string,
  ctx: HydrateContext,
) {
  const publish = await hydrated(publishId, status, ctx)
  if (!publish) return
  try {
    await callback({ ...publish, status, event })
  } catch (err) {
    console.error('[rblocks] publish callback failed', publishId, err)
  }
}
