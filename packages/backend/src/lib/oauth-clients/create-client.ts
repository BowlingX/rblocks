import type { Pool } from 'pg'

import {
  type ApplicationType,
  validateRedirectUris,
} from '@rblocks/core/auth-actions'
import { randomBytes } from 'node:crypto'

import { OAUTH_RESOURCES } from '../oauth-resources.js'
import {
  APP_CLIENT_SCOPES,
  IDENTITY_SCOPES,
  MACHINE_CLIENT_SCOPES,
} from '../oauth-scopes.js'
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

export interface CreateAppClientInput {
  clientId?: string
  name?: string
  scopes?: string[]
  redirectUris: string[]
  /** Decides the redirect-URI policy: `web` is https-only, `native` allows loopback. */
  applicationType?: ApplicationType
  /** A confidential client gets a secret; a public one authenticates with PKCE alone. */
  confidential?: boolean
  /** First-party apps may skip the consent screen. */
  skipConsent?: boolean
}

export interface CreateAppClientResult {
  clientId: string
  /** Null for a public client, which has no secret to show. */
  clientSecret: string | null
  created: boolean
}

const ON_CONFLICT_REPLACE = `do update set
        "clientSecret" = excluded."clientSecret",
        name = excluded.name,
        "redirectUris" = excluded."redirectUris",
        scopes = excluded.scopes,
        "clientCredentialsScopes" = excluded."clientCredentialsScopes",
        "grantTypes" = excluded."grantTypes",
        "tokenEndpointAuthMethod" = excluded."tokenEndpointAuthMethod",
        "applicationType" = excluded."applicationType",
        "requirePKCE" = excluded."requirePKCE",
        "skipConsent" = excluded."skipConsent",
        "updatedAt" = now()`

/** 1.7 stamps nothing that separates a provisioned client from a self-registered one. */
export const PROVISIONED_METADATA = { provisioned: true } as const

export function generateClientId() {
  return randomBytes(16).toString('base64url')
}

export function generateClientSecret() {
  return randomBytes(32).toString('base64url')
}

export function assertValidScopes(
  scopes: string[],
  allowedScopes: readonly string[] = MACHINE_CLIENT_SCOPES,
) {
  if (scopes.length === 0) {
    throw new Error(
      `At least one scope is required. Allowed scopes: ${allowedScopes.join(', ')}`,
    )
  }
  const allowed = new Set<string>(allowedScopes)
  const invalid = scopes.filter((scope) => !allowed.has(scope))
  if (invalid.length > 0) {
    throw new Error(
      `Invalid scopes: ${invalid.join(', ')}. Allowed scopes: ${allowedScopes.join(', ')}`,
    )
  }
}

interface ClientRow {
  clientId: string
  hashedSecret: string | null
  name: string
  redirectUris: string[]
  grantTypes: string[]
  tokenEndpointAuthMethod: string | null
  scopes: string[]
  clientCredentialsScopes: string[]
  applicationType: string | null
  requirePkce: boolean | null
  skipConsent: boolean | null
}

async function insertClient(pool: Pool, row: ClientRow, replace = false) {
  const { rows } = await pool.query<{ created: boolean }>(
    `insert into app_auth."oauthClient"
       (id, "clientId", "clientSecret", disabled, name,
        "redirectUris", "grantTypes", "tokenEndpointAuthMethod",
        "responseTypes", scopes, "clientCredentialsScopes",
        "applicationType", "requirePKCE", "skipConsent", metadata,
        "createdAt", "updatedAt")
     values
       ($1, $1, $2, false, $3,
        $4::jsonb, $5::jsonb, $6,
        '["code"]'::jsonb, $7::jsonb, $8::jsonb,
        $9, $10, $11, $12::jsonb,
        now(), now())
     on conflict ("clientId") ${replace ? ON_CONFLICT_REPLACE : 'do nothing'}
     returning (xmax = 0) as created`,
    [
      row.clientId,
      row.hashedSecret,
      row.name,
      JSON.stringify(row.redirectUris),
      JSON.stringify(row.grantTypes),
      row.tokenEndpointAuthMethod,
      JSON.stringify(row.scopes),
      JSON.stringify(row.clientCredentialsScopes),
      row.applicationType,
      row.requirePkce,
      row.skipConsent,
      JSON.stringify(PROVISIONED_METADATA),
    ],
  )

  await linkConfiguredResources(pool, row.clientId)

  return rows[0]?.created ?? false
}

export async function createClientCredentialsClient(
  pool: Pool,
  input: CreateOAuthClientInput = {},
) {
  const scopes = [...(input.scopes ?? MACHINE_CLIENT_SCOPES)]
  assertValidScopes(scopes)
  const clientId = input.clientId ?? generateClientId()
  const clientSecret = generateClientSecret()

  const created = await insertClient(
    pool,
    {
      clientId,
      hashedSecret: await hashClientSecret(clientSecret),
      name: input.name ?? clientId,
      redirectUris: input.redirectUris ?? [],
      grantTypes: ['client_credentials'],
      tokenEndpointAuthMethod: 'client_secret_post',
      scopes,
      // A machine token needs this second list; the delegated one stays in step.
      clientCredentialsScopes: scopes,
      applicationType: null,
      requirePkce: null,
      skipConsent: null,
    },
    input.replace,
  )

  return { clientId, clientSecret, created }
}

/**
 * An interactive client: it signs users in through the authorization-code
 * flow. PKCE is always required, and the empty `clientCredentialsScopes`
 * keeps it from minting machine tokens.
 */
export async function createAuthorizationCodeClient(
  pool: Pool,
  input: CreateAppClientInput,
): Promise<CreateAppClientResult> {
  const applicationType = input.applicationType ?? 'web'
  const scopes = [...(input.scopes ?? IDENTITY_SCOPES)]
  assertValidScopes(scopes, APP_CLIENT_SCOPES)
  validateRedirectUris(input.redirectUris, applicationType)

  const confidential = input.confidential ?? true
  const clientId = input.clientId ?? generateClientId()
  const clientSecret = confidential ? generateClientSecret() : null

  const created = await insertClient(pool, {
    clientId,
    hashedSecret: clientSecret ? await hashClientSecret(clientSecret) : null,
    name: input.name ?? clientId,
    redirectUris: [...input.redirectUris],
    grantTypes: ['authorization_code', 'refresh_token'],
    tokenEndpointAuthMethod: confidential ? 'client_secret_post' : 'none',
    scopes,
    clientCredentialsScopes: [],
    applicationType,
    requirePkce: true,
    skipConsent: input.skipConsent ?? false,
  })

  return { clientId, clientSecret, created }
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
