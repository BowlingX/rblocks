import type { Pool } from 'pg'

import {
  APP_CLIENT_SCOPES,
  IDENTITY_SCOPES,
  MACHINE_CLIENT_SCOPES,
  TOKEN_EXCHANGE_GRANT,
  validateRedirectUris,
} from '@rblocks/core/auth-actions'

import { config } from '#config.js'

import type { Queryable } from '../pg-actor.js'
import type { AppClientSpec, MachineClientSpec } from './schema.js'

import { generateClientId, generateClientSecret } from '../oauth-ids.js'
import { OAUTH_RESOURCES } from '../oauth-resources.js'
import { hashClientSecret } from '../oauth-secret.js'
import { type Actor, withActor } from '../pg-actor.js'
import { pgErrorField } from '../pg-error.js'
import { clientKeysOf, hasClientKeys } from './client-keys.js'
import {
  ClientFieldError,
  clientIdTaken,
  sessionHandoffRefused,
} from './errors.js'
import { PROVISIONED_METADATA } from './schema.js'
import { assertValidScopes } from './scopes.js'

interface ProvisionOptions {
  /** Provisioning supplies its own secret so a repeated run does not rotate it. */
  clientSecret?: string
  replace?: boolean
  /** Whom the audit trigger records. Null for the ops CLI, which has no account. */
  actor?: Actor | null
}

export type CreateOAuthClientInput = Omit<MachineClientSpec, 'kind'> &
  ProvisionOptions & { redirectUris?: string[] | null }

export type CreateAppClientInput = Omit<AppClientSpec, 'kind'> &
  ProvisionOptions

export interface CreateAppClientResult {
  clientId: string
  /** Null for a public client, which has no secret to show. */
  clientSecret: string | null
  created: boolean
}

const ON_CONFLICT_REPLACE = `do update set
        "clientSecret" = excluded."clientSecret",
        jwks = excluded.jwks,
        "jwksUri" = excluded."jwksUri",
        name = excluded.name,
        "redirectUris" = excluded."redirectUris",
        scopes = excluded.scopes,
        "clientCredentialsScopes" = excluded."clientCredentialsScopes",
        "grantTypes" = excluded."grantTypes",
        "tokenEndpointAuthMethod" = excluded."tokenEndpointAuthMethod",
        "applicationType" = excluded."applicationType",
        "requirePKCE" = excluded."requirePKCE",
        "skipConsent" = excluded."skipConsent",
        metadata = excluded.metadata,
        "updatedAt" = now()`

export interface ClientRow {
  clientId: string
  hashedSecret: string | null
  jwks: string | null
  jwksUri: string | null
  name: string
  redirectUris: string[]
  grantTypes: string[]
  tokenEndpointAuthMethod: string | null
  scopes: string[]
  clientCredentialsScopes: string[]
  applicationType: string | null
  requirePkce: boolean | null
  skipConsent: boolean | null
  metadata: Record<string, unknown>
}

/** A client as it will be stored, with the plain secret only its creator sees. */
interface ClientDraft<Secret extends string | null> {
  row: ClientRow
  clientSecret: Secret
}

const UNIQUE_VIOLATION = '23505'

/** A unique violation past `on conflict` is the service identity colliding with a user account. */
function takenIdOr(error: unknown, clientId: string) {
  return pgErrorField(error, 'code') === UNIQUE_VIOLATION
    ? clientIdTaken(clientId)
    : error
}

export function insertClient(
  pool: Pool,
  row: ClientRow,
  options: { replace?: boolean; actor?: Actor | null } = {},
) {
  return withActor(pool, options.actor, async (client) => {
    const { rows } = await client.query<{ created: boolean }>(
      `insert into app_auth."oauthClient"
       (id, "clientId", "clientSecret", jwks, "jwksUri", disabled, name,
        "redirectUris", "grantTypes", "tokenEndpointAuthMethod",
        "responseTypes", scopes, "clientCredentialsScopes",
        "applicationType", "requirePKCE", "skipConsent", metadata,
        "createdAt", "updatedAt")
     values
       ($1, $1, $2, $13, $14, false, $3,
        $4::jsonb, $5::jsonb, $6,
        '["code"]'::jsonb, $7::jsonb, $8::jsonb,
        $9, $10, $11, $12::jsonb,
        now(), now())
     on conflict ("clientId") ${options.replace ? ON_CONFLICT_REPLACE : 'do nothing'}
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
        JSON.stringify(row.metadata),
        row.jwks,
        row.jwksUri,
      ],
    )

    await linkConfiguredResources(client, row.clientId)

    return rows[0]?.created ?? false
  }).catch((error: unknown) => {
    throw takenIdOr(error, row.clientId)
  })
}

async function storeClient<Secret extends string | null>(
  pool: Pool,
  { row, clientSecret }: ClientDraft<Secret>,
  options: ProvisionOptions,
) {
  const created = await insertClient(pool, row, options)
  return { clientId: row.clientId, clientSecret, created }
}

type MachineAuth = Pick<
  ClientRow,
  'hashedSecret' | 'jwks' | 'jwksUri' | 'tokenEndpointAuthMethod'
>

function machineClientRow(
  clientId: string,
  input: CreateOAuthClientInput,
  auth: MachineAuth,
): ClientRow {
  const scopes = [...(input.scopes ?? MACHINE_CLIENT_SCOPES)]
  assertValidScopes(scopes)
  return {
    clientId,
    ...auth,
    name: input.name ?? clientId,
    redirectUris: input.redirectUris ?? [],
    grantTypes: ['client_credentials'],
    scopes,
    // A machine token needs this second list; the delegated one stays in step.
    clientCredentialsScopes: scopes,
    applicationType: null,
    requirePkce: null,
    skipConsent: null,
    metadata: PROVISIONED_METADATA,
  }
}

export async function clientCredentialsClient(
  input: CreateOAuthClientInput = {},
): Promise<ClientDraft<string>> {
  const clientId = input.clientId ?? generateClientId()
  const clientSecret = input.clientSecret ?? generateClientSecret()
  const row = machineClientRow(clientId, input, {
    hashedSecret: await hashClientSecret(clientSecret),
    jwks: null,
    jwksUri: null,
    tokenEndpointAuthMethod: 'client_secret_basic',
  })
  return { row, clientSecret }
}

export async function createPrivateKeyJwtClient(
  pool: Pool,
  input: CreateOAuthClientInput,
) {
  const row = machineClientRow(input.clientId ?? generateClientId(), input, {
    hashedSecret: null,
    ...clientKeysOf(input),
    tokenEndpointAuthMethod: 'private_key_jwt',
  })
  return await storeClient(pool, { row, clientSecret: null }, input)
}

/** Signs with its keys when given any, and holds a secret otherwise. */
export async function createMachineClient(
  pool: Pool,
  input: CreateOAuthClientInput = {},
) {
  return hasClientKeys(input)
    ? createPrivateKeyJwtClient(pool, input)
    : storeClient(pool, await clientCredentialsClient(input), input)
}

/**
 * An interactive client: it signs users in through the authorization-code
 * flow. PKCE is always required, and the empty `clientCredentialsScopes`
 * keeps it from minting machine tokens.
 */
export async function authorizationCodeClient(
  input: CreateAppClientInput,
): Promise<ClientDraft<string | null>> {
  const applicationType = input.applicationType ?? 'web'
  const scopes = [...(input.scopes ?? IDENTITY_SCOPES)]
  assertValidScopes(scopes, APP_CLIENT_SCOPES)
  validateRedirectUris(input.redirectUris, applicationType)
  if (input.sessionHandoff && applicationType !== 'native') {
    throw sessionHandoffRefused()
  }

  const confidential = input.confidential ?? true
  const clientId = input.clientId ?? generateClientId()
  const clientSecret = confidential
    ? (input.clientSecret ?? generateClientSecret())
    : null
  const row: ClientRow = {
    clientId,
    hashedSecret: clientSecret ? await hashClientSecret(clientSecret) : null,
    jwks: null,
    jwksUri: null,
    name: input.name ?? clientId,
    redirectUris: [...input.redirectUris],
    grantTypes: ['authorization_code', 'refresh_token'],
    tokenEndpointAuthMethod: confidential ? 'client_secret_basic' : 'none',
    scopes,
    clientCredentialsScopes: [],
    applicationType,
    requirePkce: true,
    skipConsent: input.skipConsent ?? false,
    metadata: {
      ...PROVISIONED_METADATA,
      ...(input.sessionHandoff && { sessionHandoff: true }),
    },
  }
  return { row, clientSecret }
}

export async function createAuthorizationCodeClient(
  pool: Pool,
  input: CreateAppClientInput,
): Promise<CreateAppClientResult> {
  return storeClient(pool, await authorizationCodeClient(input), input)
}

// The CLI never runs the plugin init that seeds oauthResource, and seedMode is
// insertOnly, so this must write the rows the provider would have written.
export async function linkConfiguredResources(
  pool: Queryable,
  clientId: string,
) {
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

export interface CreateResourceServerClientInput extends ProvisionOptions {
  clientId?: string | null
  name?: string | null
  /** Configured `MCP_RESOURCES` whose tokens the client may exchange; without them, whatever `MCP_RESOURCES` lists when it exchanges. */
  subjectResources?: readonly string[]
}

function subjectResourceError() {
  return new ClientFieldError(
    'subjectResources',
    `A resource server exchanges tokens for configured MCP resources: ${config.MCP_RESOURCES.join(', ') || 'none configured'}`,
  )
}

/** An explicit list is stored; without one the client follows `MCP_RESOURCES` as configured at exchange time. */
function subjectResourcesMetadata(resources: readonly string[] | undefined) {
  if (resources === undefined) {
    if (config.MCP_RESOURCES.length === 0) throw subjectResourceError()
    return {}
  }
  const unique = [...new Set(resources)]
  if (
    unique.length === 0 ||
    unique.some((resource) => !config.MCP_RESOURCES.includes(resource))
  ) {
    throw subjectResourceError()
  }
  return { subjectResources: unique }
}

/**
 * A resource server, such as a separately hosted MCP endpoint, that trades the
 * tokens clients send it for backend tokens (RFC 8693). It requests no scopes of
 * its own: an exchanged token carries at most the scopes of the token it replaces.
 */
export async function resourceServerClient(
  input: CreateResourceServerClientInput,
): Promise<ClientDraft<string>> {
  const subjectResources = subjectResourcesMetadata(input.subjectResources)
  const clientId = input.clientId ?? generateClientId()
  const clientSecret = input.clientSecret ?? generateClientSecret()
  const row: ClientRow = {
    clientId,
    hashedSecret: await hashClientSecret(clientSecret),
    jwks: null,
    jwksUri: null,
    name: input.name ?? clientId,
    redirectUris: [],
    grantTypes: [TOKEN_EXCHANGE_GRANT],
    tokenEndpointAuthMethod: 'client_secret_basic',
    scopes: [],
    clientCredentialsScopes: [],
    applicationType: null,
    requirePkce: null,
    skipConsent: null,
    metadata: { ...PROVISIONED_METADATA, ...subjectResources },
  }
  return { row, clientSecret }
}

export async function createResourceServerClient(
  pool: Pool,
  input: CreateResourceServerClientInput,
) {
  return storeClient(pool, await resourceServerClient(input), input)
}
