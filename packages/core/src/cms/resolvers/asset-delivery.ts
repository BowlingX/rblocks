import type { OAuthTokenClient } from '#cms/publish'
import type { AssetDeliveryRaw, FetchAssetDelivery } from '#fields'
import type { AssetDeliveryQuery as AssetDeliveryData } from '#gql/graphql.js'

import {
  executeGraphQL,
  isTransientRequestError,
  isUnauthenticatedError,
} from '../execute-graphql.js'
import { AssetDeliveryQuery } from './operations.js'

export interface BuiltinResolversOptions {
  /** Token source for the backend GraphQL API, e.g. `createServiceTokenClient(...)`. */
  tokenClient: Pick<OAuthTokenClient, 'getAccessToken'> &
    Partial<Pick<OAuthTokenClient, 'invalidate'>>
  /** Override the GraphQL endpoint (defaults to `process.env.BLOCKS_GRAPHQL_URL` or `/api/graphql`). */
  endpoint?: string
  /** Defaults to global `fetch`. Override for tests. */
  fetchFn?: typeof fetch
}

type DeliveryRow = AssetDeliveryData['assetDelivery'][number]

function toDeliveryRaw(row: DeliveryRow): AssetDeliveryRaw {
  return {
    id: row.id,
    kind: row.kind,
    mimeType: row.mimeType ?? null,
    width: row.width ?? null,
    height: row.height ?? null,
    thumbhash: row.thumbhash ?? null,
    src: row.src ?? null,
    sources: row.sources.map((s) => ({ width: s.width, url: s.url })),
    downloadUrl: row.downloadUrl ?? null,
    altText: row.altText ?? null,
    customMetadata: (row.customMetadata ?? null) as Record<
      string,
      unknown
    > | null,
  }
}

export function createAssetDeliveryFetcher(
  options: BuiltinResolversOptions,
): FetchAssetDelivery {
  const fetchDelivery = (
    ids: string[],
    config: unknown,
    authToken: string,
    signal: AbortSignal | undefined,
  ) =>
    executeGraphQL(
      AssetDeliveryQuery,
      {
        ids,
        image: (config as { image?: unknown } | undefined)?.image ?? null,
      },
      {
        endpoint: options.endpoint,
        authToken,
        fetchFn: options.fetchFn,
        fetchInit: { signal },
      },
    )

  return async (ids, config, signal) => {
    if (ids.length === 0) return new Map()

    // Acquiring a token is idempotent and cheap, so any acquisition failure
    // gets one repeat; the query itself is retried only below.
    const attempt = async () => {
      const token = await options.tokenClient
        .getAccessToken()
        .catch(() => options.tokenClient.getAccessToken())
      return fetchDelivery(ids, config, token, signal)
    }

    const data = await attempt().catch((error: unknown) => {
      // A token can be rejected while still inside its own lifetime — the
      // issuer restarted, or the grant was revoked.
      if (isUnauthenticatedError(error)) {
        if (!options.tokenClient.invalidate) throw error
        options.tokenClient.invalidate()
      } else if (!isTransientRequestError(error)) {
        throw error
      }
      return attempt()
    })

    return new Map(
      data.assetDelivery.map((row) => [row.id, toDeliveryRaw(row)]),
    )
  }
}
