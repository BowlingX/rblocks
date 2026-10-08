import { AVATAR_ROUTE } from '#auth-actions'
import { DEFAULT_ASSET_PROXY_BASE } from '#cms/assets/proxy-url.js'
import { toWsUrl } from '#utils/to-ws-url.js'

interface BackendUrlInput {
  baseURL?: string
  assetProxyBasePath?: string
  graphqlUrl?: string
}

export interface BackendUrls {
  assetProxyBase: string
  avatarBase: string
  graphqlUrl: string | undefined
  collaborationUrl: string
}

export function resolveBackendUrls({
  baseURL,
  assetProxyBasePath,
  graphqlUrl,
}: BackendUrlInput) {
  const origin = (baseURL ? URL.parse(baseURL) : null)?.origin ?? null
  return {
    assetProxyBase:
      assetProxyBasePath ??
      (origin ? `${origin}/api/assets` : DEFAULT_ASSET_PROXY_BASE),
    avatarBase: `${origin ?? ''}${AVATAR_ROUTE}/`,
    graphqlUrl: graphqlUrl ?? (origin ? `${origin}/api/graphql` : undefined),
    collaborationUrl: toWsUrl(
      origin ? `${origin}/api/collaboration` : '/api/collaboration',
    ),
  }
}
