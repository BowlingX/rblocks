import type { Pool } from 'pg'

import { TOKEN_EXCHANGE_GRANT } from '@rblocks/core/auth-actions'

import { hashClientSecret } from '../oauth-secret.js'
import {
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
  grantTypes: readonly string[]
  scopes: readonly string[]
  clientCredentialsScopes: readonly string[]
}

function sameMembers(left: readonly string[], right: readonly string[]) {
  const wanted = new Set(right)
  const stored = new Set(left)
  return (
    stored.size === wanted.size && [...stored].every((item) => wanted.has(item))
  )
}

async function holdsGrant(
  pool: Pool,
  { clientId, clientSecret }: EnsureClientInput,
  grant: ClientGrant,
) {
  const { rows } = await pool.query<{
    clientSecret: string | null
    tokenEndpointAuthMethod: string | null
    grantTypes: string[] | null
    scopes: string[] | null
    clientCredentialsScopes: string[] | null
  }>(
    `select "clientSecret", "tokenEndpointAuthMethod", "grantTypes", scopes,
       "clientCredentialsScopes"
     from app_auth."oauthClient"
     where "clientId" = $1`,
    [clientId],
  )
  const stored = rows[0]
  return (
    stored !== undefined &&
    stored.clientSecret === (await hashClientSecret(clientSecret)) &&
    stored.tokenEndpointAuthMethod === 'client_secret_basic' &&
    sameMembers(stored.grantTypes ?? [], grant.grantTypes) &&
    sameMembers(stored.scopes ?? [], grant.scopes) &&
    sameMembers(
      stored.clientCredentialsScopes ?? [],
      grant.clientCredentialsScopes,
    )
  )
}

async function ensureClient(
  pool: Pool,
  input: EnsureClientInput,
  grant: ClientGrant,
  write: () => Promise<unknown>,
) {
  if (await holdsGrant(pool, input, grant)) {
    await linkConfiguredResources(pool, input.clientId)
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
    input,
    {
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
    input,
    {
      grantTypes: [TOKEN_EXCHANGE_GRANT],
      scopes: [],
      clientCredentialsScopes: [],
    },
    () => createResourceServerClient(pool, { ...input, replace: true }),
  )
}
