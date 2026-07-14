import type { Hono } from 'hono'

import { config } from '#config.js'
import { createClientCredentialsClient } from '#lib/oauth-clients/create-client.js'
import { authPool } from '#pg/pool.js'

interface OAuthTestClient {
  clientId: string
  clientSecret: string
}

let counter = 0

export async function createTestOAuthClient(
  options: { scopes?: string[] } = {},
): Promise<OAuthTestClient> {
  counter += 1
  const { clientId, clientSecret } = await createClientCredentialsClient(
    authPool,
    {
      clientId: `test-client-${counter}-${Date.now().toString(36)}`,
      scopes: options.scopes,
      redirectUris: ['http://localhost/cb'],
    },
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
