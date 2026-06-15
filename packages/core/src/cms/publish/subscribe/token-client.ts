export interface OAuthTokenClientOptions {
  /** Full URL of the OAuth token endpoint, e.g. `http://localhost:9005/api/auth/oauth2/token`. */
  endpoint: string
  clientId: string
  clientSecret: string
  /**
   * Audience identifier of the resource server the token will be used against
   * (e.g. `http://localhost:9005`).
   */
  resource: string
  /** Narrows the token to least privilege; omit for the client's full scope. */
  scope?: string
  /** Defaults to global `fetch`. Override for tests. */
  fetchFn?: typeof fetch
  /** Defaults to `Date.now`. Override for tests. */
  now?: () => number
}

export interface OAuthTokenClient {
  getAccessToken(): Promise<string>
  /**
   * Synchronously read the most recently issued token, or `null` if the cache
   * is empty/expired
   */
  peekToken(): string | null
  /** Forget the cached token so the next `getAccessToken()` re-POSTs. */
  invalidate(): void
}

interface TokenResponse {
  access_token: string
  token_type: string
  expires_in?: number
  scope?: string
}

/** Refresh `EXPIRY_SKEW_MS` before the JWT's `exp` to absorb clock skew. */
const EXPIRY_SKEW_MS = 60_000

export function createOAuthTokenClient(
  options: OAuthTokenClientOptions,
): OAuthTokenClient {
  const fetchFn = options.fetchFn ?? fetch
  const now = options.now ?? Date.now

  let cached: { token: string; expiresAt: number } | null = null
  let inFlight: Promise<string> | null = null

  async function fetchNewToken(): Promise<string> {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: options.clientId,
      client_secret: options.clientSecret,
      resource: options.resource,
    })
    if (options.scope) body.set('scope', options.scope)
    const response = await fetchFn(options.endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        accept: 'application/json',
      },
      body,
    })
    if (!response.ok) {
      throw new Error(
        `OAuth token request failed: ${response.status} ${response.statusText}`,
      )
    }
    const json = (await response.json()) as TokenResponse
    const ttlMs = (json.expires_in ?? 300) * 1000
    cached = { token: json.access_token, expiresAt: now() + ttlMs }
    return json.access_token
  }

  return {
    getAccessToken() {
      if (cached && cached.expiresAt - EXPIRY_SKEW_MS > now()) {
        return Promise.resolve(cached.token)
      }
      if (inFlight) return inFlight
      inFlight = fetchNewToken().finally(() => {
        inFlight = null
      })
      return inFlight
    },
    peekToken() {
      if (!cached) return null
      if (cached.expiresAt - EXPIRY_SKEW_MS <= now()) return null
      return cached.token
    },
    invalidate() {
      cached = null
    },
  }
}

export function deriveTokenEndpoint(authUrl: string): string {
  return `${authUrl.replace(/\/+$/u, '')}/oauth2/token`
}

export interface ServiceTokenClientOptions {
  authUrl: string
  graphqlUrl: string
  clientId: string
  clientSecret: string
  resource?: string
  /** Narrows the token to least privilege; omit for the client's full scope. */
  scope?: string
  fetchFn?: typeof fetch
  now?: () => number
}

export function createServiceTokenClient(
  options: ServiceTokenClientOptions,
): OAuthTokenClient {
  return createOAuthTokenClient({
    endpoint: deriveTokenEndpoint(options.authUrl),
    clientId: options.clientId,
    clientSecret: options.clientSecret,
    resource: options.resource ?? new URL(options.graphqlUrl).origin,
    scope: options.scope,
    fetchFn: options.fetchFn,
    now: options.now,
  })
}
