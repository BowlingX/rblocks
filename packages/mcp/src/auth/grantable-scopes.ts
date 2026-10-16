import type { AuthInfo } from '@modelcontextprotocol/server'

import { createGraphQLClient } from '#graphql/client.js'
import { GrantableScopesQuery } from '#graphql/operations.js'

const GRANTABLE_SCOPES = 'grantableScopes'

/** The scopes the caller could obtain; null when the backend cannot tell, `refused` once it no longer accepts the token. */
export function grantableScopesLoader(options: {
  graphqlEndpoint: string
  fetchFn?: typeof fetch
}) {
  return async (token: string) => {
    let refused = false
    const gql = createGraphQLClient({
      endpoint: options.graphqlEndpoint,
      token,
      fetchFn: options.fetchFn,
      onRefused: () => {
        refused = true
      },
    })
    const data = await gql(GrantableScopesQuery, {}).catch(() => null)
    if (refused) return 'refused' as const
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
