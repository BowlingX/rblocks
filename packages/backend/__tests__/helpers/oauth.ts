import type { Hono } from 'hono'

import {
  encodeBasicCredentials,
  signPrivateKeyJwtClientAssertion,
} from '@better-auth/core/oauth2'
import {
  NATIVE_APP_CLIENT_ID,
  NATIVE_APP_REDIRECT_URI,
  NATIVE_APP_SCOPES,
} from '@rblocks/core/auth-actions'
import { exportJWK, generateKeyPair } from 'jose'
import { createHash, randomBytes } from 'node:crypto'

import { config } from '#config.js'
import {
  createMachineClient,
  type CreateOAuthClientInput,
} from '#lib/oauth-clients/create-client.js'

import { getCtx } from './test-context.js'

interface OAuthTestClient {
  clientId: string
  clientSecret: string
}

let counter = 0

async function readJson<T>(response: Response, what: string): Promise<T> {
  const body = await response.text()
  if (!response.ok) {
    throw new Error(`${what} failed: ${response.status} ${body}`)
  }
  return JSON.parse(body) as T
}

export async function createSecretClient(input: CreateOAuthClientInput = {}) {
  const { clientSecret, ...client } = await createMachineClient(
    getCtx().authPool,
    input,
  )
  if (clientSecret === null) throw new Error('The client holds no secret.')
  return { ...client, clientSecret }
}

export async function createTestOAuthClient(
  options: { scopes?: string[] } = {},
): Promise<OAuthTestClient> {
  counter += 1
  const { clientId, clientSecret } = await createSecretClient({
    clientId: `test-client-${counter}-${Date.now().toString(36)}`,
    scopes: options.scopes,
    redirectUris: ['http://localhost/cb'],
  })
  return { clientId, clientSecret }
}

export async function disableOAuthClient(clientId: string) {
  await getCtx().authPool.query(
    `update app_auth."oauthClient" set disabled = true where "clientId" = $1`,
    [clientId],
  )
}

export interface TokenResponse {
  access_token: string
  token_type: string
  expires_in: number
  scope?: string
}

/** Token request authenticated with `client_secret_basic`. */
export function requestClientToken(
  app: Hono,
  client: OAuthTestClient,
  params: Record<string, string>,
  headers: Record<string, string> = {},
) {
  return app.request('/api/auth/oauth2/token', {
    method: 'POST',
    headers: {
      authorization: encodeBasicCredentials(
        client.clientId,
        client.clientSecret,
      ),
      'content-type': 'application/x-www-form-urlencoded',
      ...headers,
    },
    body: new URLSearchParams(params),
  })
}

export async function generateSigningKeys() {
  const { publicKey, privateKey } = await generateKeyPair('ES256', {
    extractable: true,
  })
  return {
    publicJwk: await exportJWK(publicKey),
    privateJwk: await exportJWK(privateKey),
  }
}

/** Addresses the assertion to the issuer, as the MCP SDK does. */
export async function requestPrivateKeyJwtToken(
  app: Hono,
  clientId: string,
  privateJwk: JsonWebKey,
) {
  const assertion = await signPrivateKeyJwtClientAssertion({
    clientId,
    tokenEndpoint: config.AUTH_ISSUER,
    privateKeyJwk: privateJwk,
    algorithm: 'ES256',
  })
  return app.request('/api/auth/oauth2/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_assertion_type:
        'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
      client_assertion: assertion,
      resource: config.AUTH_AUDIENCE,
    }),
  })
}

export async function fetchClientCredentialsToken(
  app: Hono,
  client: OAuthTestClient,
  options: {
    resource?: string
    scope?: string
    headers?: Record<string, string>
  } = {},
): Promise<TokenResponse> {
  const response = await requestClientToken(
    app,
    client,
    {
      grant_type: 'client_credentials',
      resource: options.resource ?? config.AUTH_AUDIENCE,
      ...(options.scope ? { scope: options.scope } : {}),
    },
    options.headers,
  )
  const body = await response.text()
  if (!response.ok) {
    throw new Error(`Token request failed: ${response.status} ${body}`)
  }
  return JSON.parse(body) as TokenResponse
}

export function bearerHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` }
}

export const OAUTH_REDIRECT_URI = 'http://localhost:6274/oauth/callback'

export interface DelegatedToken {
  accessToken: string
  clientId: string
}

export async function registerAgentClient(
  app: Hono,
  grantableScopes: readonly string[],
  clientName?: string,
): Promise<string> {
  counter += 1
  const registration = await app.request('/api/auth/oauth2/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      client_name: clientName ?? `agent-${counter}-${Date.now().toString(36)}`,
      redirect_uris: [OAUTH_REDIRECT_URI],
      scope: grantableScopes.join(' '),
      // Loopback needs native, and 1.7 issues a secret unless `none` is asked for.
      application_type: 'native',
      token_endpoint_auth_method: 'none',
    }),
  })
  const { client_id: clientId } = await readJson<{ client_id: string }>(
    registration,
    'agent registration',
  )
  return clientId
}

export interface UserTokenResponse extends TokenResponse {
  scope: string
  refresh_token?: string
}

/** POSTs a form to the token or revocation endpoint. */
export function postOAuthForm(
  app: Hono,
  endpoint: 'token' | 'revoke',
  body: Record<string, string>,
) {
  return app.request(`/api/auth/oauth2/${endpoint}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
  })
}

/** Puts rotated refresh tokens past their reuse interval, so presenting one again is a replay. */
export function endRefreshReuseInterval(
  column: 'clientId' | 'userId',
  value: string,
) {
  return getCtx().authPool.query(
    `update "oauthRefreshToken"
        set "rotationReplayExpiresAt" = now() - interval '1 second'
      where "${column}" = $1 and "rotatedAt" is not null`,
    [value],
  )
}

export function refreshTokens(
  app: Hono,
  clientId: string,
  refreshToken: string,
  resource = config.AUTH_AUDIENCE,
) {
  return postOAuthForm(app, 'token', {
    grant_type: 'refresh_token',
    client_id: clientId,
    refresh_token: refreshToken,
    resource,
  })
}

interface PkceAuthorization {
  clientId: string
  redirectUri: string
  scope: string
  resource?: string
  uiLocales?: string
}

async function consentTo(
  app: Hono,
  loginHeaders: Headers,
  consentPage: URL,
): Promise<URL> {
  const consented = await app.request('/api/auth/oauth2/consent', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...Object.fromEntries(loginHeaders.entries()),
    },
    body: JSON.stringify({
      accept: true,
      oauth_query: consentPage.searchParams.toString(),
    }),
  })
  const { url } = await readJson<{ url?: string }>(consented, 'consent')
  if (!url) throw new Error('consent returned no authorization url')
  return new URL(url)
}

/** Where authorizing sends the logged-in user: the client's redirect, or the consent screen. */
export async function authorizationLocation(
  app: Hono,
  loginHeaders: Headers,
  authorization: PkceAuthorization,
  challenge = 'x'.repeat(43),
): Promise<string> {
  const query = new URLSearchParams({
    client_id: authorization.clientId,
    redirect_uri: authorization.redirectUri,
    response_type: 'code',
    scope: authorization.scope,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    ...(authorization.uiLocales && { ui_locales: authorization.uiLocales }),
  })
  const authorized = await app.request(
    `/api/auth/oauth2/authorize?${query.toString()}`,
    { headers: loginHeaders },
  )
  const location = authorized.headers.get('location')
  if (!location) throw new Error('authorize did not redirect')
  return location
}

async function authorizationCode(
  app: Hono,
  loginHeaders: Headers,
  authorization: PkceAuthorization,
  challenge: string,
): Promise<string> {
  const location = await authorizationLocation(
    app,
    loginHeaders,
    authorization,
    challenge,
  )
  const callback = location.startsWith(authorization.redirectUri)
    ? new URL(location)
    : await consentTo(app, loginHeaders, new URL(location))
  const code = callback.searchParams.get('code')
  if (!code) throw new Error('authorize returned no authorization code')
  return code
}

/**
 * Signs the logged-in user in to `clientId` through authorization code with
 * PKCE, consenting where the client asks for it, and returns the token response.
 */
export async function authorizeWithPkce(
  app: Hono,
  loginHeaders: Headers,
  authorization: PkceAuthorization,
): Promise<UserTokenResponse> {
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  const code = await authorizationCode(
    app,
    loginHeaders,
    authorization,
    challenge,
  )
  const response = await postOAuthForm(app, 'token', {
    grant_type: 'authorization_code',
    client_id: authorization.clientId,
    code,
    code_verifier: verifier,
    redirect_uri: authorization.redirectUri,
    resource: authorization.resource ?? config.AUTH_AUDIENCE,
  })
  return readJson<UserTokenResponse>(response, 'Token request')
}

/** The native editor's authorization, as the app requests it. */
export const NATIVE_AUTHORIZATION = {
  clientId: NATIVE_APP_CLIENT_ID,
  redirectUri: NATIVE_APP_REDIRECT_URI,
  scope: NATIVE_APP_SCOPES.join(' '),
}

export function nativeAppSignIn(
  app: Hono,
  loginHeaders: Headers,
  scope = NATIVE_AUTHORIZATION.scope,
) {
  return authorizeWithPkce(app, loginHeaders, {
    ...NATIVE_AUTHORIZATION,
    scope,
  })
}

/**
 * Runs the full dynamic-registration + authorization-code + consent flow as the
 * logged-in user, returning a delegated token that carries both `sub` and `azp`.
 */
export async function fetchDelegatedToken(
  app: Hono,
  loginHeaders: Headers,
  options: {
    scope: string
    resource?: string
    clientName?: string
    grantableScopes: readonly string[]
  },
): Promise<DelegatedToken> {
  const clientId = await registerAgentClient(
    app,
    options.grantableScopes,
    options.clientName,
  )
  const { access_token: accessToken } = await authorizeWithPkce(
    app,
    loginHeaders,
    {
      clientId,
      redirectUri: OAUTH_REDIRECT_URI,
      scope: options.scope,
      resource: options.resource,
    },
  )
  return { accessToken, clientId }
}
