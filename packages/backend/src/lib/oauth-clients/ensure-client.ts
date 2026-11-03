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
  const { rows } = await pool.query<StoredClient>(
    `select "clientSecret" as "hashedSecret", name, "tokenEndpointAuthMethod",
       "grantTypes", scopes, "clientCredentialsScopes", "redirectUris",
       "applicationType", "requirePKCE" as "requirePkce", "skipConsent"
     from app_auth."oauthClient"
     where "clientId" = $1`,
    [row.clientId],
  )
  const stored = rows[0]
  return (
    stored !== undefined &&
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

/** The native editor's public PKCE client; `skipConsent` signs people in without the consent screen. */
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
    scopes: [...NATIVE_APP_SCOPES],
    redirectUris: [NATIVE_APP_REDIRECT_URI],
  })
  return ensureClient(pool, row)
}
