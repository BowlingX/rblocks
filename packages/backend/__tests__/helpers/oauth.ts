import type { Hono } from 'hono'

import {
  encodeBasicCredentials,
  signPrivateKeyJwtClientAssertion,
} from '@better-auth/core/oauth2'
import { exportJWK, generateKeyPair } from 'jose'
import { createHash, randomBytes } from 'node:crypto'

import { config } from '#config.js'
import { createClientCredentialsClient } from '#lib/oauth-clients/create-client.js'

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

export async function createTestOAuthClient(
  options: { scopes?: string[] } = {},
): Promise<OAuthTestClient> {
  counter += 1
  const { clientId, clientSecret } = await createClientCredentialsClient(
    getCtx().authPool,
    {
      clientId: `test-client-${counter}-${Date.now().toString(36)}`,
      scopes: options.scopes,
      redirectUris: ['http://localhost/cb'],
    },
  )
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

async function registerAgentClient(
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

async function authorizeAndConsent(
  app: Hono,
  loginHeaders: Headers,
  query: URLSearchParams,
): Promise<string> {
  const authorized = await app.request(
    `/api/auth/oauth2/authorize?${query.toString()}`,
    { headers: loginHeaders },
  )
  const location = authorized.headers.get('location')
  if (!location) throw new Error('authorize did not redirect to consent')

  const consented = await app.request('/api/auth/oauth2/consent', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...Object.fromEntries(loginHeaders.entries()),
    },
    body: JSON.stringify({
      accept: true,
      oauth_query: new URL(location).searchParams.toString(),
    }),
  })
  const { url } = await readJson<{ url?: string }>(consented, 'consent')
  if (!url) throw new Error('consent returned no authorization url')
  const code = new URL(url).searchParams.get('code')
  if (!code) throw new Error('consent did not return an authorization code')
  return code
}

async function exchangeAuthorizationCode(
  app: Hono,
  body: URLSearchParams,
): Promise<string> {
  const response = await app.request('/api/auth/oauth2/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  })
  const { access_token: accessToken } = await readJson<{
    access_token: string
  }>(response, 'Token request')
  return accessToken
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
  const verifier = randomBytes(32).toString('base64url')
  const clientId = await registerAgentClient(
    app,
    options.grantableScopes,
    options.clientName,
  )

  const code = await authorizeAndConsent(
    app,
    loginHeaders,
    new URLSearchParams({
      client_id: clientId,
      redirect_uri: OAUTH_REDIRECT_URI,
      response_type: 'code',
      scope: options.scope,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
    }),
  )

  const accessToken = await exchangeAuthorizationCode(
    app,
    new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      code,
      code_verifier: verifier,
      redirect_uri: OAUTH_REDIRECT_URI,
      resource: options.resource ?? config.AUTH_AUDIENCE,
    }),
  )
  return { accessToken, clientId }
}
