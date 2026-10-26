import {
  createCachedTokenClient,
  type TokenCache,
  type TokenClient,
} from '#utils/cached-token-client.js'
import { requestToken } from '#utils/token-request.js'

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
  /** Shares the issued token with other clients given the same cache, such as those of each module copy Next.js dev builds. */
  cache?: TokenCache
}

export type OAuthTokenClient = TokenClient

interface TokenResponse {
  access_token: string
  token_type: string
  expires_in?: number
  scope?: string
}

function formEncode(value: string) {
  return new URLSearchParams({ v: value }).toString().slice('v='.length)
}

/** `client_secret_basic` as RFC 6749 §2.3.1 spells it: both parts form-encoded before base64. */
function basicAuthorization(clientId: string, clientSecret: string) {
  return `Basic ${btoa(`${formEncode(clientId)}:${formEncode(clientSecret)}`)}`
}

export function createOAuthTokenClient(options: OAuthTokenClientOptions) {
  const fetchFn = options.fetchFn ?? fetch

  async function fetchNewToken() {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      resource: options.resource,
    })
    if (options.scope) body.set('scope', options.scope)
    const response = await requestToken(
      'OAuth token request',
      options.endpoint,
      () =>
        fetchFn(options.endpoint, {
          method: 'POST',
          headers: {
            authorization: basicAuthorization(
              options.clientId,
              options.clientSecret,
            ),
            'content-type': 'application/x-www-form-urlencoded',
            accept: 'application/json',
          },
          body,
        }),
      options.now,
    )
    const json = (await response.json()) as TokenResponse
    return {
      token: json.access_token,
      ttlMs: (json.expires_in ?? 300) * 1000,
    }
  }

  return createCachedTokenClient(fetchNewToken, options.now, options.cache)
}

export function deriveTokenEndpoint(authUrl: string) {
  return `${authUrl.replace(/\/+$/u, '')}/oauth2/token`
}

export interface ServiceTokenClientOptions {
  authUrl: string
  graphqlUrl: string
  clientId: string
  clientSecret: string
  /** The backend's `AUTH_AUDIENCE`; defaults to the origin of `graphqlUrl`, so pass it when that URL is internal. */
  resource?: string
  /** Narrows the token to least privilege; omit for the client's full scope. */
  scope?: string
  fetchFn?: typeof fetch
  now?: () => number
  cache?: TokenCache
}

export function createServiceTokenClient(options: ServiceTokenClientOptions) {
  return createOAuthTokenClient({
    endpoint: deriveTokenEndpoint(options.authUrl),
    clientId: options.clientId,
    clientSecret: options.clientSecret,
    resource: options.resource ?? new URL(options.graphqlUrl).origin,
    scope: options.scope,
    fetchFn: options.fetchFn,
    now: options.now,
    cache: options.cache,
  })
}
