import type { JWTPayload } from 'jose'
import type { Pool } from 'pg'

import type { AuthApi } from '../lib/auth.js'
import type { CollabContext } from './context.js'

import { banInForce, DEFAULT_ROLE } from '../lib/permissions.js'
import {
  resolveBearerIdentity,
  verifiedBearerClaims,
} from '../pg/pg-settings.js'

export interface CollabAuthDeps {
  auth: { api: Pick<AuthApi, 'getSession' | 'getJwks'> }
  pool: Pool
}

async function contextFromSession(headers: Headers, deps: CollabAuthDeps) {
  const session = await deps.auth.api.getSession({ headers })
  if (!session || banInForce(session.user)) return null
  return {
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role ?? DEFAULT_ROLE,
    permissions: session.permissions,
    clientId: null,
  }
}

async function contextFromBearer(claims: JWTPayload, deps: CollabAuthDeps) {
  const identity = await resolveBearerIdentity(claims, deps.pool)
  return identity && !identity.secondFactorPending ? identity : null
}

/**
 * Resolves the collab identity from the pre-upgrade headers; a presented bearer is
 * authoritative and throws when verification fails. Machine clients edit as their
 * service identity, within their grant.
 */
export async function resolveCollabContext(
  headers: Headers,
  deps: CollabAuthDeps,
) {
  const claims = await verifiedBearerClaims(headers, deps.auth)
  const context = claims
    ? await contextFromBearer(claims, deps)
    : await contextFromSession(headers, deps)
  if (!context) return null

  // A cached room hands over the draft on sync without re-running any RLS
  // query, so read access must be checked here; `readOnly` governs writing only.
  if (!context.permissions.includes('content_read')) return null
  return context
}

export function collabReadOnly(context: CollabContext) {
  return !context.permissions.includes('content_write')
}
