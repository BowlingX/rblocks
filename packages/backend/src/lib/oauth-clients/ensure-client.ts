import type { Pool } from 'pg'

import {
  NATIVE_APP_CLIENT_ID,
  NATIVE_APP_REDIRECT_URI,
  NATIVE_APP_SCOPES,
} from '@rblocks/core/auth-actions'

import {
  authorizationCodeClient,
  type ClientRow,
  clientCredentialsClient,
  insertClient,
  linkConfiguredResources,
  resourceServerClient,
} from './create-client.js'
import { PROVISIONED_METADATA, sessionHandoffClient } from './schema.js'

interface EnsureClientInput {
  clientId: string
  clientSecret: string
  name: string
}

const LIST_FIELDS = [
  'grantTypes',
  'scopes',
  'clientCredentialsScopes',
  'redirectUris',
] as const satisfies readonly (keyof ClientRow)[]

const SCALAR_FIELDS = [
  'hashedSecret',
  'name',
  'tokenEndpointAuthMethod',
  'applicationType',
  'requirePkce',
  'skipConsent',
] as const satisfies readonly (keyof ClientRow)[]

type StoredClient = {
  [Field in (typeof LIST_FIELDS)[number] | (typeof SCALAR_FIELDS)[number]]:
    | ClientRow[Field]
    | null
}

function sameMembers(left: readonly string[], right: readonly string[]) {
  const wanted = new Set(right)
  const stored = new Set(left)
  return (
    stored.size === wanted.size && [...stored].every((item) => wanted.has(item))
  )
}

async function holdsRow(pool: Pool, row: ClientRow) {
  const { rows } = await pool.query<StoredClient & { holdsMetadata: boolean }>(
    `select "clientSecret" as "hashedSecret", name, "tokenEndpointAuthMethod",
       "grantTypes", scopes, "clientCredentialsScopes", "redirectUris",
       "applicationType", "requirePKCE" as "requirePkce", "skipConsent",
       metadata @> $2::jsonb as "holdsMetadata"
     from app_auth."oauthClient"
     where "clientId" = $1`,
    [row.clientId, JSON.stringify(row.metadata ?? PROVISIONED_METADATA)],
  )
  const stored = rows[0]
  return (
    stored?.holdsMetadata === true &&
    SCALAR_FIELDS.every((field) => stored[field] === row[field]) &&
    LIST_FIELDS.every((field) => sameMembers(stored[field] ?? [], row[field]))
  )
}

/** Writes the client only when its stored row differs; true when it did. */
async function ensureClient(pool: Pool, row: ClientRow) {
  if (await holdsRow(pool, row)) {
    await linkConfiguredResources(pool, row.clientId)
    return false
  }
  await insertClient(pool, row, { replace: true })
  return true
}

export async function ensureMachineClient(
  pool: Pool,
  input: EnsureClientInput & { scopes: readonly string[] },
) {
  const { row } = await clientCredentialsClient({
    ...input,
    scopes: [...input.scopes],
  })
  return ensureClient(pool, row)
}

export async function ensureResourceServerClient(
  pool: Pool,
  input: EnsureClientInput,
) {
  const { row } = await resourceServerClient(input)
  return ensureClient(pool, row)
}

const NATIVE_APP_NAME = 'rblocks Editor'

/** The native editor's public PKCE client, which hands off its session; `skipConsent` signs people in without the consent screen. */
export async function ensureNativeAppClient(
  pool: Pool,
  { skipConsent = false } = {},
) {
  const { row } = await authorizationCodeClient({
    clientId: NATIVE_APP_CLIENT_ID,
    name: NATIVE_APP_NAME,
    applicationType: 'native',
    confidential: false,
    skipConsent,
    sessionHandoff: true,
    scopes: [...NATIVE_APP_SCOPES],
    redirectUris: [NATIVE_APP_REDIRECT_URI],
  })
  return ensureClient(pool, row)
}

const HANDOFF_PROBLEMS: Record<
  keyof typeof sessionHandoffClient.shape,
  string
> = {
  applicationType: 'is no native app client',
  disabled: 'is disabled',
  metadata: 'has no Session handoff',
}

/** Why `clientId` cannot sign the native app in and hand off its session; null when it can. */
export async function nativeClientProblem(pool: Pool, clientId: string) {
  const { rows } = await pool.query(
    `select "applicationType", disabled, metadata
     from app_auth."oauthClient"
     where "clientId" = $1`,
    [clientId],
  )
  if (!rows[0]) return 'does not exist'
  const { error } = sessionHandoffClient.safeParse(rows[0])
  if (!error) return null
  const field = error.issues[0]?.path[0] as keyof typeof HANDOFF_PROBLEMS
  return HANDOFF_PROBLEMS[field]
}
