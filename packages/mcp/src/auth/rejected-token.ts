import type { AuthInfo } from '@modelcontextprotocol/server'

const rejected = new Map<string, number>()

const nowSeconds = () => Date.now() / 1000

/** Remembers a token the backend refused (a revoked grant) until it expires, so its next request gets a 401 challenge. */
export function markTokenRejected(authInfo: AuthInfo | undefined) {
  if (!authInfo?.expiresAt) return
  const now = nowSeconds()
  for (const [token, expiresAt] of rejected) {
    if (expiresAt <= now) rejected.delete(token)
  }
  rejected.set(authInfo.token, authInfo.expiresAt)
}

export function isTokenRejected(authInfo: AuthInfo) {
  const expiresAt = rejected.get(authInfo.token)
  return expiresAt !== undefined && expiresAt > nowSeconds()
}
