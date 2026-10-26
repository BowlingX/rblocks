export interface TokenClient {
  getAccessToken(): Promise<string>
  /**
   * Synchronously read the most recently issued token, or `null` if the cache
   * is empty/expired
   */
  peekToken(): string | null
  /** Forget the cached token, or only `refused` when given, so the next `getAccessToken()` requests a new one. */
  invalidate(refused?: string): void
}

export interface IssuedToken {
  token: string
  ttlMs: number
}

/** Holds the token a client last issued; clients given the same cache reuse each other's token. */
export interface TokenCache {
  issued: { token: string; expiresAt: number } | null
}

/** Refresh `EXPIRY_SKEW_MS` before the token expires to absorb clock skew. */
const EXPIRY_SKEW_MS = 60_000

/** Caches a bearer token for its lifetime; concurrent callers share one request for a new token. */
export function createCachedTokenClient(
  issue: () => Promise<IssuedToken>,
  now: () => number = Date.now,
  shared?: TokenCache,
) {
  const cache = shared ?? { issued: null }
  let inFlight: Promise<string> | null = null

  const peekToken = () => {
    const { issued } = cache
    return issued && issued.expiresAt - EXPIRY_SKEW_MS > now()
      ? issued.token
      : null
  }

  return {
    getAccessToken() {
      const token = peekToken()
      if (token) return Promise.resolve(token)
      inFlight ??= issue()
        .then((issued) => {
          cache.issued = {
            token: issued.token,
            expiresAt: now() + issued.ttlMs,
          }
          return issued.token
        })
        .finally(() => {
          inFlight = null
        })
      return inFlight
    },
    peekToken,
    invalidate(refused?: string) {
      if (refused === undefined || cache.issued?.token === refused)
        cache.issued = null
    },
  }
}
