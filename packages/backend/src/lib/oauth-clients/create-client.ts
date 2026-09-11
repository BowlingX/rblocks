import type { Pool } from 'pg'

import { randomBytes } from 'node:crypto'

import { OAUTH_RESOURCES } from '../oauth-resources.js'
import { MACHINE_CLIENT_SCOPES } from '../oauth-scopes.js'
import { hashClientSecret } from '../oauth-secret.js'

export interface CreateOAuthClientInput {
  clientId?: string
  name?: string
  scopes?: string[]
  redirectUris?: string[]
  replace?: boolean
}

export interface CreateOAuthClientResult {
  clientId: string
  clientSecret: string
  created: boolean
}

const ON_CONFLICT_REPLACE = `do update set
        "clientSecret" = excluded."clientSecret",
        name = excluded.name,
        "redirectUris" = excluded."redirectUris",
        scopes = excluded.scopes,
        "clientCredentialsScopes" = excluded."clientCredentialsScopes",
        "updatedAt" = now()`

/** 1.7 stamps nothing that separates a provisioned client from a self-registered one. */
export const PROVISIONED_METADATA = { provisioned: true } as const

export function generateClientId() {
  return randomBytes(16).toString('base64url')
}

export function generateClientSecret() {
  return randomBytes(32).toString('base64url')
}

export function assertValidScopes(scopes: string[]) {
  if (scopes.length === 0) {
    throw new Error(
      `At least one scope is required. Allowed scopes: ${MACHINE_CLIENT_SCOPES.join(', ')}`,
    )
  }
  const allowed = new Set<string>(MACHINE_CLIENT_SCOPES)
  const invalid = scopes.filter((scope) => !allowed.has(scope))
  if (invalid.length > 0) {
    throw new Error(
      `Invalid scopes: ${invalid.join(', ')}. Allowed scopes: ${MACHINE_CLIENT_SCOPES.join(', ')}`,
    )
  }
}

export async function createClientCredentialsClient(
  pool: Pool,
  input: CreateOAuthClientInput = {},
) {
  const scopes = input.scopes ?? MACHINE_CLIENT_SCOPES
  assertValidScopes(scopes)
  const clientId = input.clientId ?? generateClientId()
  const clientSecret = generateClientSecret()
  const hashedSecret = await hashClientSecret(clientSecret)

  const { rows } = await pool.query<{ created: boolean }>(
    `insert into app_auth."oauthClient"
       (id, "clientId", "clientSecret", disabled, name,
        "redirectUris", "grantTypes", "tokenEndpointAuthMethod",
        "responseTypes", scopes, "clientCredentialsScopes", metadata,
        "createdAt", "updatedAt")
     values
       ($1, $1, $2, false, $3,
        $4::jsonb, '["client_credentials"]'::jsonb, 'client_secret_post',
        '["code"]'::jsonb, $5::jsonb, $5::jsonb, $6::jsonb,
        now(), now())
     on conflict ("clientId") ${input.replace ? ON_CONFLICT_REPLACE : 'do nothing'}
     returning (xmax = 0) as created`,
    [
      clientId,
      hashedSecret,
      input.name ?? clientId,
      JSON.stringify(input.redirectUris ?? []),
      JSON.stringify(scopes),
      JSON.stringify(PROVISIONED_METADATA),
    ],
  )

  await linkConfiguredResources(pool, clientId)

  return { clientId, clientSecret, created: rows[0]?.created ?? false }
}

// The CLI never runs the plugin init that seeds oauthResource, and seedMode is
// insertOnly, so this must write the rows the provider would have written.
export async function linkConfiguredResources(pool: Pool, clientId: string) {
  const identifiers = OAUTH_RESOURCES.map((resource) => resource.identifier)
  const names = OAUTH_RESOURCES.map((resource) => resource.name)

  await pool.query(
    `with seeded as (
       insert into app_auth."oauthResource" (id, identifier, name, "createdAt", "updatedAt")
       select gen_random_uuid()::text, identifier, name, now(), now()
       from unnest($2::text[], $3::text[]) as seed(identifier, name)
       on conflict (identifier) do nothing
     )
     insert into app_auth."oauthClientResource" (id, "clientId", "resourceId", "createdAt")
     select gen_random_uuid()::text, $1, identifier, now()
     from unnest($2::text[]) as identifier
     on conflict ("clientId", "resourceId") do nothing`,
    [clientId, identifiers, names],
  )
}
