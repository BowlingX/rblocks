import type { AuthInfo, OAuthTokenVerifier } from '@modelcontextprotocol/server'

import { LRUMap } from '@rblocks/core/internal/utils/lru-map.js'

import { invalidToken } from './verifier.js'

/** Far above the tokens one instance sees refused within their few minutes of life. */
const rejected = new LRUMap<string, true>(1024)

/** Remembers a token the backend refused (a revoked grant), so its next request gets a 401 challenge. */
export function markTokenRejected(authInfo: AuthInfo | undefined) {
  if (authInfo) rejected.set(authInfo.token, true)
}

export function isTokenRejected(authInfo: AuthInfo) {
  return rejected.has(authInfo.token)
}

/** Refuses a token the backend already refused; an expired one never gets this far. */
export function refusingRejected(
  verifier: OAuthTokenVerifier,
): OAuthTokenVerifier {
  return {
    async verifyAccessToken(token) {
      const authInfo = await verifier.verifyAccessToken(token)
      if (rejected.has(token))
        throw invalidToken('The access token was revoked')
      return authInfo
    },
  }
}
