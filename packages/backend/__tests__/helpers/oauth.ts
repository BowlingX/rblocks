import type { Hono } from 'hono'

import { config } from '#config.js'
import { OAUTH_SCOPES } from '#lib/auth.js'
import { hashClientSecret } from '#lib/oauth-secret.js'
import { authPool } from '#pg/pool.js'

interface OAuthTestClient {
  clientId: string
  clientSecret: string
}

let counter = 0

// Bypasses better-auth's admin-only `createOAuthClient` API by inserting
// directly and pre-hashing the secret to match what the `/oauth2/token`
// endpoint expects.
export async function createTestOAuthClient(
  options: { scopes?: string[] } = {},
): Promise<OAuthTestClient> {
  counter += 1
  const clientId = `test-client-${counter}-${Date.now().toString(36)}`
  const clientSecret = `secret-${counter}-${cryptoRandomString()}`
  const hashedSecret = await hashClientSecret(clientSecret)

  await authPool.query(
    `insert into app_auth."oauthClient"
       (id, "clientId", "clientSecret", disabled,
        "redirectUris", "grantTypes", "tokenEndpointAuthMethod",
        "responseTypes", scopes, "createdAt", "updatedAt")
     values
       ($1, $1, $2, false,
        '["http://localhost/cb"]'::jsonb, $3::jsonb, 'client_secret_post',
        '["code"]'::jsonb, $4::jsonb, now(), now())`,
    [
      clientId,
      hashedSecret,
      JSON.stringify(['client_credentials']),
      JSON.stringify(options.scopes ?? OAUTH_SCOPES),
    ],
  )

  return { clientId, clientSecret }
}

export async function disableOAuthClient(clientId: string) {
  await authPool.query(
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

export async function fetchClientCredentialsToken(
  app: Hono,
  client: OAuthTestClient,
  options: { resource?: string } = {},
): Promise<TokenResponse> {
  const resource = options.resource ?? config.AUTH_AUDIENCE
  const response = await app.request('/api/auth/oauth2/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: client.clientId,
      client_secret: client.clientSecret,
      resource,
    }),
  })
  const body = await response.text()
  if (!response.ok) {
    throw new Error(`Token request failed: ${response.status} ${body}`)
  }
  return JSON.parse(body) as TokenResponse
}

export function bearerHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` }
}

function cryptoRandomString(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  let s = ''
  for (const b of bytes) s += b.toString(16).padStart(2, '0')
  return s
}
