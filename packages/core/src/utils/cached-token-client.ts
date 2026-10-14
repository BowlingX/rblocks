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

/** Refresh `EXPIRY_SKEW_MS` before the token expires to absorb clock skew. */
const EXPIRY_SKEW_MS = 60_000

/** Caches a bearer token for its lifetime; concurrent callers share one request for a new token. */
export function createCachedTokenClient(
  issue: () => Promise<IssuedToken>,
  now: () => number = Date.now,
) {
  let cached: { token: string; expiresAt: number } | null = null
  let inFlight: Promise<string> | null = null

  const peekToken = () =>
    cached && cached.expiresAt - EXPIRY_SKEW_MS > now() ? cached.token : null

  return {
    getAccessToken() {
      const token = peekToken()
      if (token) return Promise.resolve(token)
      inFlight ??= issue()
        .then((issued) => {
          cached = { token: issued.token, expiresAt: now() + issued.ttlMs }
          return issued.token
        })
        .finally(() => {
          inFlight = null
        })
      return inFlight
    },
    peekToken,
    invalidate(refused?: string) {
      if (refused === undefined || cached?.token === refused) cached = null
    },
  }
}
