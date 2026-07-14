import type { Pool } from 'pg'

import { randomBytes } from 'node:crypto'

import { OAUTH_SCOPES } from '../oauth-scopes.js'
import { hashClientSecret } from '../oauth-secret.js'

export interface CreateOAuthClientInput {
  clientId?: string
  name?: string
  scopes?: string[]
  redirectUris?: string[]
}

export interface CreateOAuthClientResult {
  clientId: string
  clientSecret: string
  created: boolean
}

export function generateClientId(): string {
  return randomBytes(16).toString('base64url')
}

export function assertValidScopes(scopes: string[]): void {
  if (scopes.length === 0) {
    throw new Error(
      `At least one scope is required. Allowed scopes: ${OAUTH_SCOPES.join(', ')}`,
    )
  }
  const allowed = new Set<string>(OAUTH_SCOPES)
  const invalid = scopes.filter((scope) => !allowed.has(scope))
  if (invalid.length > 0) {
    throw new Error(
      `Invalid scopes: ${invalid.join(', ')}. Allowed scopes: ${OAUTH_SCOPES.join(', ')}`,
    )
  }
}

export async function createClientCredentialsClient(
  pool: Pool,
  input: CreateOAuthClientInput = {},
): Promise<CreateOAuthClientResult> {
  const scopes = input.scopes ?? OAUTH_SCOPES
  assertValidScopes(scopes)
  const clientId = input.clientId ?? generateClientId()
  const clientSecret = randomBytes(32).toString('base64url')
  const hashedSecret = await hashClientSecret(clientSecret)

  const { rowCount } = await pool.query(
    `insert into app_auth."oauthClient"
       (id, "clientId", "clientSecret", disabled, name,
        "redirectUris", "grantTypes", "tokenEndpointAuthMethod",
        "responseTypes", scopes, "createdAt", "updatedAt")
     values
       ($1, $1, $2, false, $3,
        $4::jsonb, '["client_credentials"]'::jsonb, 'client_secret_post',
        '["code"]'::jsonb, $5::jsonb, now(), now())
     on conflict ("clientId") do nothing`,
    [
      clientId,
      hashedSecret,
      input.name ?? clientId,
      JSON.stringify(input.redirectUris ?? []),
      JSON.stringify(scopes),
    ],
  )

  return { clientId, clientSecret, created: (rowCount ?? 0) > 0 }
}
