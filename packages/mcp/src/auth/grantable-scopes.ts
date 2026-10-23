import type { AuthInfo } from '@modelcontextprotocol/server'

import { createGraphQLClient } from '#graphql/client.js'
import { GrantableScopesQuery } from '#graphql/operations.js'

import type { BackendCredentials } from './backend-token.js'

import { isTokenRejected } from './rejected-token.js'

const GRANTABLE_SCOPES = 'grantableScopes'

/** The scopes the caller could obtain; null when the backend cannot tell, `refused` once it no longer accepts the token. */
export function grantableScopesLoader(options: {
  graphqlEndpoint: string
  backendCredentials: BackendCredentials
  fetchFn?: typeof fetch
}) {
  return async (authInfo: AuthInfo) => {
    const gql = createGraphQLClient({
      endpoint: options.graphqlEndpoint,
      authInfo,
      backendCredentials: options.backendCredentials,
      fetchFn: options.fetchFn,
    })
    const data = await gql(GrantableScopesQuery, {}).catch(() => null)
    if (isTokenRejected(authInfo)) return 'refused' as const
    return (
      data?.currentGrantableScopes?.filter(
        (scope): scope is string => scope !== null,
      ) ?? null
    )
  }
}

export function withGrantableScopes(
  authInfo: AuthInfo,
  scopes: readonly string[] | null,
) {
  if (!scopes) return authInfo
  return {
    ...authInfo,
    extra: { ...authInfo.extra, [GRANTABLE_SCOPES]: scopes },
  }
}

/** The scopes tools are offered for: on `tools/list` those the caller could obtain, otherwise the token's own. */
export function listedScopes(authInfo: AuthInfo) {
  const grantable = authInfo.extra?.[GRANTABLE_SCOPES]
  return Array.isArray(grantable) ? (grantable as string[]) : authInfo.scopes
}
