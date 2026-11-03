import type { Pool } from 'pg'

import {
  NATIVE_APP_CLIENT_ID,
  NATIVE_APP_REDIRECT_URI,
  NATIVE_APP_SCOPES,
  TOKEN_EXCHANGE_GRANT,
} from '@rblocks/core/auth-actions'

import { hashClientSecret } from '../oauth-secret.js'
import {
  createAuthorizationCodeClient,
  createClientCredentialsClient,
  createResourceServerClient,
  linkConfiguredResources,
} from './create-client.js'

interface EnsureClientInput {
  clientId: string
  clientSecret: string
  name: string
}

interface ClientGrant {
  /** Null for a public client. */
  secret: string | null
  tokenEndpointAuthMethod: string
  grantTypes: readonly string[]
  scopes: readonly string[]
  clientCredentialsScopes: readonly string[]
  redirectUris: readonly string[]
  applicationType: string | null
  requirePkce: boolean | null
  skipConsent: boolean | null
}

interface StoredClient {
  secret: string | null
  tokenEndpointAuthMethod: string | null
  grantTypes: string[] | null
  scopes: string[] | null
  clientCredentialsScopes: string[] | null
  redirectUris: string[] | null
  applicationType: string | null
  requirePkce: boolean | null
  skipConsent: boolean | null
}

const LIST_FIELDS = [
  'grantTypes',
  'scopes',
  'clientCredentialsScopes',
  'redirectUris',
] as const

const SCALAR_FIELDS = [
  'tokenEndpointAuthMethod',
  'applicationType',
  'requirePkce',
  'skipConsent',
] as const

/** What a client without a redirect stores in the columns only interactive clients use. */
const NO_REDIRECTS = {
  redirectUris: [],
  applicationType: null,
  requirePkce: null,
  skipConsent: null,
} as const

function sameMembers(left: readonly string[], right: readonly string[]) {
  const wanted = new Set(right)
  const stored = new Set(left)
  return (
    stored.size === wanted.size && [...stored].every((item) => wanted.has(item))
  )
}

async function holdsGrant(pool: Pool, clientId: string, grant: ClientGrant) {
  const { rows } = await pool.query<StoredClient>(
    `select "clientSecret" as secret, "tokenEndpointAuthMethod", "grantTypes",
       scopes, "clientCredentialsScopes", "redirectUris", "applicationType",
       "requirePKCE" as "requirePkce", "skipConsent"
     from app_auth."oauthClient"
     where "clientId" = $1`,
    [clientId],
  )
  const stored = rows[0]
  if (!stored) return false
  const secret = grant.secret && (await hashClientSecret(grant.secret))
  return (
    stored.secret === secret &&
    SCALAR_FIELDS.every((field) => stored[field] === grant[field]) &&
    LIST_FIELDS.every((field) => sameMembers(stored[field] ?? [], grant[field]))
  )
}

async function ensureClient(
  pool: Pool,
  clientId: string,
  grant: ClientGrant,
  write: () => Promise<unknown>,
) {
  if (await holdsGrant(pool, clientId, grant)) {
    await linkConfiguredResources(pool, clientId)
    return false
  }
  await write()
  return true
}

export function ensureMachineClient(
  pool: Pool,
  input: EnsureClientInput & { scopes: readonly string[] },
) {
  return ensureClient(
    pool,
    input.clientId,
    {
      ...NO_REDIRECTS,
      secret: input.clientSecret,
      tokenEndpointAuthMethod: 'client_secret_basic',
      grantTypes: ['client_credentials'],
      scopes: input.scopes,
      clientCredentialsScopes: input.scopes,
    },
    () =>
      createClientCredentialsClient(pool, {
        ...input,
        scopes: [...input.scopes],
        replace: true,
      }),
  )
}

export function ensureResourceServerClient(
  pool: Pool,
  input: EnsureClientInput,
) {
  return ensureClient(
    pool,
    input.clientId,
    {
      ...NO_REDIRECTS,
      secret: input.clientSecret,
      tokenEndpointAuthMethod: 'client_secret_basic',
      grantTypes: [TOKEN_EXCHANGE_GRANT],
      scopes: [],
      clientCredentialsScopes: [],
    },
    () => createResourceServerClient(pool, { ...input, replace: true }),
  )
}

const NATIVE_APP_NAME = 'rblocks Editor'

/** The native editor's public PKCE client; `skipConsent` signs people in without the consent screen. */
export function ensureNativeAppClient(
  pool: Pool,
  { skipConsent = false } = {},
) {
  const redirectUris = [NATIVE_APP_REDIRECT_URI]
  return ensureClient(
    pool,
    NATIVE_APP_CLIENT_ID,
    {
      secret: null,
      tokenEndpointAuthMethod: 'none',
      grantTypes: ['authorization_code', 'refresh_token'],
      scopes: NATIVE_APP_SCOPES,
      clientCredentialsScopes: [],
      redirectUris,
      applicationType: 'native',
      requirePkce: true,
      skipConsent,
    },
    () =>
      createAuthorizationCodeClient(pool, {
        clientId: NATIVE_APP_CLIENT_ID,
        name: NATIVE_APP_NAME,
        applicationType: 'native',
        confidential: false,
        skipConsent,
        scopes: [...NATIVE_APP_SCOPES],
        redirectUris,
        replace: true,
      }),
  )
}
