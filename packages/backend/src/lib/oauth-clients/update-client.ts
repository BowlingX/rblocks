import type { Pool } from 'pg'

import {
  APP_CLIENT_SCOPES,
  type ApplicationType,
  MACHINE_CLIENT_SCOPES,
  TOKEN_EXCHANGE_GRANT,
  validateRedirectUris,
} from '@rblocks/core/auth-actions'

import type { OauthClientUpdate } from './schema.js'

import { type Actor, type Queryable, withActor } from '../pg-actor.js'
import { clientKeysOf, hasClientKeys } from './client-keys.js'
import { ClientFieldError, sessionHandoffRefused } from './errors.js'
import { assertValidScopes } from './scopes.js'

interface ClientRow {
  grant_types: string[] | null
  application_type: string | null
  auth_method: string | null
  can_hand_off: boolean
}

/** Changes the fields an admin may edit; the secret, id and grants stay as they are. Audited as `actor`, null for the ops CLI. */
export function updateOauthClient(
  pool: Pool,
  clientId: string,
  input: OauthClientUpdate,
  actor?: Actor | null,
) {
  return withActor(pool, actor, (client) =>
    updateClientRow(client, clientId, input),
  )
}

function assertNoAppFields(input: OauthClientUpdate) {
  if (input.redirectUris) {
    throw new ClientFieldError(
      'redirectUris',
      'Machine clients have no redirect URIs',
    )
  }
  if (input.skipConsent != null) {
    throw new ClientFieldError('skipConsent', 'Machine clients have no consent')
  }
}

function assertOnlyName(input: OauthClientUpdate) {
  const field = (['scopes', 'redirectUris', 'skipConsent'] as const).find(
    (name) => input[name] != null,
  )
  if (field) {
    throw new ClientFieldError(field, 'A resource server only takes a new name')
  }
}

function assertHandoffAllowed(existing: ClientRow, input: OauthClientUpdate) {
  if (input.sessionHandoff != null && !existing.can_hand_off) {
    throw sessionHandoffRefused()
  }
}

function checkedChanges(existing: ClientRow, input: OauthClientUpdate) {
  const grants = existing.grant_types ?? []
  if (grants.includes(TOKEN_EXCHANGE_GRANT)) assertOnlyName(input)
  const isMachine = grants.includes('client_credentials')
  if (input.scopes) {
    assertValidScopes(
      input.scopes,
      isMachine ? MACHINE_CLIENT_SCOPES : APP_CLIENT_SCOPES,
    )
  }
  if (isMachine) assertNoAppFields(input)
  assertHandoffAllowed(existing, input)
  if (input.redirectUris) {
    validateRedirectUris(
      input.redirectUris,
      (existing.application_type as ApplicationType | null) ?? 'web',
    )
  }
  return { isMachine, keys: checkedKeys(existing, input) }
}

function checkedKeys(existing: ClientRow, input: OauthClientUpdate) {
  if (!hasClientKeys(input)) return null
  if (existing.auth_method !== 'private_key_jwt') {
    throw new ClientFieldError(
      input.jwks == null ? 'jwksUri' : 'jwks',
      'Only a private key JWT client has public keys',
    )
  }
  return clientKeysOf(input)
}

function jsonOrNull(value: unknown) {
  return value ? JSON.stringify(value) : null
}

async function updateClientRow(
  db: Queryable,
  clientId: string,
  input: OauthClientUpdate,
) {
  const { rows } = await db.query<ClientRow>(
    `select
       array(select jsonb_array_elements_text("grantTypes"))::text[] as grant_types,
       "applicationType" as application_type,
       "tokenEndpointAuthMethod" as auth_method,
       app_private.oauth_client_session_handoff(metadata, "grantTypes", "applicationType") is not null as can_hand_off
     from app_auth."oauthClient" where "clientId" = $1
     for no key update`,
    [clientId],
  )
  const existing = rows[0]
  if (!existing) return false
  const { isMachine, keys } = checkedChanges(existing, input)

  await db.query(
    `update app_auth."oauthClient"
     set name = coalesce($2, name),
         scopes = coalesce($3::jsonb, scopes),
         "clientCredentialsScopes" = case
           when $4 and $3::jsonb is not null then $3::jsonb
           else "clientCredentialsScopes" end,
         "redirectUris" = coalesce($5::jsonb, "redirectUris"),
         "skipConsent" = coalesce($6, "skipConsent"),
         jwks = case when $7 then $8 else jwks end,
         "jwksUri" = case when $7 then $9 else "jwksUri" end,
         metadata = metadata || jsonb_strip_nulls(jsonb_build_object('sessionHandoff', $10::boolean)),
         "updatedAt" = now()
     where "clientId" = $1`,
    [
      clientId,
      input.name ?? null,
      jsonOrNull(input.scopes),
      isMachine,
      jsonOrNull(input.redirectUris),
      input.skipConsent ?? null,
      keys !== null,
      keys?.jwks ?? null,
      keys?.jwksUri ?? null,
      input.sessionHandoff ?? null,
    ],
  )
  await db.query(
    `select app_private.audit_admin('OAUTH_CLIENT_UPDATED', null, $1)`,
    [clientId],
  )
  return true
}
