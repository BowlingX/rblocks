import type { OAuthTokenClient } from '#cms/publish'
import type { AssetDeliveryRaw, FetchAssetDelivery } from '#fields'
import type { AssetDeliveryQuery as AssetDeliveryData } from '#gql/graphql.js'

import { executeGraphQL } from '../execute-graphql.js'
import { AssetDeliveryQuery } from './operations.js'

export interface BuiltinResolversOptions {
  /** Token source for the backend GraphQL API, e.g. `createServiceTokenClient(...)`. */
  tokenClient: Pick<OAuthTokenClient, 'getAccessToken'>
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
  return async (ids, config) => {
    if (ids.length === 0) return new Map()

    const authToken = await options.tokenClient.getAccessToken()
    const data = await executeGraphQL(
      AssetDeliveryQuery,
      { ids, image: config?.image ?? null },
      {
        endpoint: options.endpoint,
        authToken,
        fetchFn: options.fetchFn,
      },
    )
    return new Map(
      data.assetDelivery.map((row) => [row.id, toDeliveryRaw(row)]),
    )
  }
}
