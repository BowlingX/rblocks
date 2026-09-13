import type { Pool } from 'pg'

import {
  type ApplicationType,
  validateRedirectUris,
} from '@rblocks/core/auth-actions'

import type { OauthClientUpdate } from './schema.js'

import {
  APP_CLIENT_SCOPES,
  assertValidScopes,
  MACHINE_CLIENT_SCOPES,
} from '../oauth-scopes.js'

interface ClientRow {
  grant_types: string[] | null
  application_type: string | null
}

/** Changes the fields an admin may edit; the secret, id and grants stay as they are. */
export async function updateOauthClient(
  pool: Pool,
  clientId: string,
  input: OauthClientUpdate,
) {
  const { rows } = await pool.query<ClientRow>(
    `select
       array(select jsonb_array_elements_text("grantTypes"))::text[] as grant_types,
       "applicationType" as application_type
     from app_auth."oauthClient" where "clientId" = $1`,
    [clientId],
  )
  const existing = rows[0]
  if (!existing) return false

  const isMachine = (existing.grant_types ?? []).includes('client_credentials')
  if (input.scopes) {
    assertValidScopes(
      input.scopes,
      isMachine ? MACHINE_CLIENT_SCOPES : APP_CLIENT_SCOPES,
    )
  }
  // A machine client has no redirect URIs, so unvalidated ones are never stored.
  const redirectUris = isMachine ? undefined : input.redirectUris
  if (redirectUris) {
    validateRedirectUris(
      redirectUris,
      (existing.application_type as ApplicationType | null) ?? 'web',
    )
  }

  await pool.query(
    `update app_auth."oauthClient"
     set name = coalesce($2, name),
         scopes = coalesce($3::jsonb, scopes),
         "clientCredentialsScopes" = case
           when $4 and $3::jsonb is not null then $3::jsonb
           else "clientCredentialsScopes" end,
         "redirectUris" = coalesce($5::jsonb, "redirectUris"),
         "skipConsent" = coalesce($6, "skipConsent"),
         "updatedAt" = now()
     where "clientId" = $1`,
    [
      clientId,
      input.name ?? null,
      input.scopes ? JSON.stringify(input.scopes) : null,
      isMachine,
      redirectUris ? JSON.stringify(redirectUris) : null,
      input.skipConsent ?? null,
    ],
  )
  return true
}
