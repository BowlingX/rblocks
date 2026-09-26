import type { Pool } from 'pg'

import { decodeBasicCredentials } from '@better-auth/core/oauth2'
import { decodeJwt } from 'jose'

import { OAUTH_PROVIDER_SCOPES } from '../oauth-scopes.js'

export const TOKEN_PATH = '/oauth2/token'
export const AUTHORIZE_PATH = '/oauth2/authorize'

const VOCABULARY: ReadonlySet<string> = new Set(OAUTH_PROVIDER_SCOPES)

export interface TokenRequestBody {
  grant_type?: unknown
  scope?: unknown
  client_id?: unknown
  client_assertion?: unknown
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

/**
 * The granted part of a requested `scope`, or null to leave the request as is. MCP
 * clients request the scope a resource challenges with; RFC 6749 §3.3 lets the
 * server issue less.
 */
export async function narrowedScope(
  pool: Pool,
  grant: 'authorization_code' | 'client_credentials',
  clientId: string | null,
  scope: unknown,
) {
  if (!clientId || typeof scope !== 'string') return null
  const requested = new Set(scope.split(' ').filter(Boolean))
  if (!requested.isSubsetOf(VOCABULARY)) return null

  const { rows } = await pool.query<{
    scopes: string[] | null
    machine: string[] | null
  }>(
    `select scopes, "clientCredentialsScopes" as machine
       from app_auth."oauthClient" where "clientId" = $1`,
    [clientId],
  )
  const row = rows[0]
  const granted = new Set(
    (grant === 'client_credentials' ? row?.machine : row?.scopes) ?? [],
  )
  const kept = [...requested].filter((item) => granted.has(item))
  if (kept.length === 0 || kept.length === requested.size) return null
  return kept.join(' ')
}
