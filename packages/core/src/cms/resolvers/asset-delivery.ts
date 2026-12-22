import type { AssetDeliveryConfig } from '#cms/assets/delivery-config.js'
import type { OAuthTokenClient } from '#cms/publish'
import type {
  AssetDeliveryRaw,
  AssetDeliveryRequest,
  FetchAssetDelivery,
} from '#fields'
import type { AssetDeliveryQuery as AssetDeliveryData } from '#gql/graphql.js'

import { assetVariantKey } from '#cms/assets'
import { isTransientRequestError, retryAfterOf } from '#utils/request-errors.js'

import { executeGraphQL, isUnauthenticatedError } from '../execute-graphql.js'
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

// Codegen makes every nullable field optional; the raw row requires a null.
function orNull<T>(value: T | null | undefined): T | null {
  return value ?? null
}

function toDeliveryRaw(row: DeliveryRow): AssetDeliveryRaw {
  return {
    id: row.id,
    kind: row.kind,
    mimeType: orNull(row.mimeType),
    width: orNull(row.width),
    height: orNull(row.height),
    thumbhash: orNull(row.thumbhash),
    src: orNull(row.src),
    sources: row.sources.map((s) => ({ width: s.width, url: s.url })),
    downloadUrl: orNull(row.downloadUrl),
    altText: orNull(row.altText),
    caption: orNull(row.caption),
    customMetadata: orNull(row.customMetadata) as Record<
      string,
      unknown
    > | null,
    transform: orNull(row.transform),
  }
}

function deliveryVariables(requests: AssetDeliveryRequest[], config: unknown) {
  return {
    // `null`, never `''`, so an unedited batch sends the variables it always did.
    requests: requests.map(({ id, transform }) => ({
      id,
      transform: transform || null,
    })),
    image: (config as { image?: unknown } | undefined)?.image ?? null,
  }
}

function queryDelivery(
  options: BuiltinResolversOptions,
  requests: AssetDeliveryRequest[],
  config: unknown,
  authToken: string,
  signal: AbortSignal | undefined,
) {
  return executeGraphQL(
    AssetDeliveryQuery,
    deliveryVariables(requests, config),
    {
      endpoint: options.endpoint,
      authToken,
      fetchFn: options.fetchFn,
      fetchInit: { signal },
    },
  )
}

/** Delivered rows by the key their placement looks them up with. */
export function deliveryByVariant(rows: readonly AssetDeliveryRaw[]) {
  return new Map(
    rows.map((row) => [assetVariantKey(row.id, row.transform), row]),
  )
}

type DeliveryRequest = (
  document: typeof AssetDeliveryQuery,
  variables: ReturnType<typeof deliveryVariables>,
) => Promise<AssetDeliveryData>

/** Reads delivery rows over a GraphQL transport that brings its own credential. */
export async function readAssetDelivery(
  request: DeliveryRequest,
  requests: AssetDeliveryRequest[],
  config?: AssetDeliveryConfig,
) {
  const data = await request(
    AssetDeliveryQuery,
    deliveryVariables(requests, config),
  )
  return data.assetDelivery.map(toDeliveryRaw)
}

export function createAssetDeliveryFetcher(
  options: BuiltinResolversOptions,
): FetchAssetDelivery {
  return async (requests, config, signal) => {
    if (requests.length === 0) return new Map()

    // Acquiring a token is idempotent and cheap, so any acquisition failure
    // gets one repeat; the query itself is retried only below.
    let token: string | undefined
    const attempt = async () => {
      token = await options.tokenClient
        .getAccessToken()
        .catch(() => options.tokenClient.getAccessToken())
      return queryDelivery(options, requests, config, token, signal)
    }

    const data = await attempt().catch((error: unknown) => {
      // A token can be rejected while still inside its own lifetime — the
      // issuer restarted, or the grant was revoked.
      if (isUnauthenticatedError(error)) {
        if (!options.tokenClient.invalidate) throw error
        options.tokenClient.invalidate(token)
      } else if (
        !isTransientRequestError(error) ||
        retryAfterOf(error) !== null
      ) {
        throw error
      }
      return attempt()
    })

    return deliveryByVariant(data.assetDelivery.map(toDeliveryRaw))
  }
}
