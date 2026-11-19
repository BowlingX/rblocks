import type { Pool } from 'pg'

import { decodeBasicCredentials } from '@better-auth/core/oauth2'
import { decodeJwt } from 'jose'

import {
  OAUTH_PROVIDER_SCOPES,
  SELF_REGISTERED_CLIENT_SCOPES,
} from '../oauth-scopes.js'

export const TOKEN_PATH = '/oauth2/token'
export const AUTHORIZE_PATH = '/oauth2/authorize'
export const REGISTER_PATH = '/oauth2/register'

const VOCABULARY: ReadonlySet<string> = new Set(OAUTH_PROVIDER_SCOPES)
const SELF_REGISTERED: ReadonlySet<string> = new Set(
  SELF_REGISTERED_CLIENT_SCOPES,
)

export interface TokenRequestBody {
  grant_type?: unknown
  scope?: unknown
  client_id?: unknown
  client_assertion?: unknown
  refresh_token?: unknown
}

function basicClientId(authorization: string) {
  try {
    return decodeBasicCredentials(authorization).clientId
  } catch {
    return null
  }
}

function assertionClientId(assertion: string) {
  try {
    const claims = decodeJwt(assertion)
    return claims.sub ?? claims.iss ?? null
  } catch {
    return null
  }
}

/** Unverified; it only picks the grant to narrow against, and the endpoint still authenticates the client. */
export function claimedClientId(
  body: TokenRequestBody,
  authorization: string | null | undefined,
) {
  const fromHeader = authorization ? basicClientId(authorization) : null
  if (fromHeader) return fromHeader
  if (typeof body.client_assertion === 'string') {
    return assertionClientId(body.client_assertion)
  }
  return typeof body.client_id === 'string' ? body.client_id : null
}

function requestedScopes(scope: unknown) {
  if (typeof scope !== 'string') return null
  const requested = new Set(scope.split(' ').filter(Boolean))
  return requested.isSubsetOf(VOCABULARY) ? requested : null
}

function keptScope(
  requested: ReadonlySet<string>,
  granted: ReadonlySet<string>,
) {
  const kept = requested.intersection(granted)
  if (kept.size === 0 || kept.size === requested.size) return null
  return [...kept].join(' ')
}

export function narrowedRegistrationScope(scope: unknown) {
  const requested = requestedScopes(scope)
  return requested && keptScope(requested, SELF_REGISTERED)
}

/**
 * The granted part of a requested `scope`, or null to leave the request as is. MCP
 * clients request the scope a resource challenges with; RFC 6749 §3.3 lets the
 * server issue less. A CIMD client not stored yet narrows to the self-registered scopes.
 */
export async function narrowedScope(
  pool: Pool,
  grant: 'authorization_code' | 'client_credentials',
  clientId: string | null,
  scope: unknown,
) {
  const requested = requestedScopes(scope)
  if (!clientId || !requested) return null

  const { rows } = await pool.query<{
    scopes: string[] | null
    machine: string[] | null
  }>(
    `select scopes, "clientCredentialsScopes" as machine
       from app_auth."oauthClient" where "clientId" = $1`,
    [clientId],
  )
  const row = rows[0]
  if (!row && grant === 'authorization_code') {
    return keptScope(requested, SELF_REGISTERED)
  }
  const granted =
    (grant === 'client_credentials' ? row?.machine : row?.scopes) ?? []
  return keptScope(requested, new Set(granted))
}
