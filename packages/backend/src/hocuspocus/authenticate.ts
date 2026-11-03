import type { Pool } from 'pg'

import type { CredentialRequest } from '#pg/access-token.js'
import type { CredentialAuth } from '#pg/pg-settings.js'

import { verifiedAccessClaims } from '#pg/access-token.js'
import { activeBearerIdentity } from '#pg/bearer-identity.js'
import { activeSession } from '#pg/pg-settings.js'

import type { CollabContext } from './context.js'

import { DEFAULT_ROLE } from '../lib/permissions.js'

export interface CollabAuthDeps {
  auth: CredentialAuth
  pool: Pool
}

async function contextFromSession(headers: Headers, deps: CollabAuthDeps) {
  const session = await activeSession(headers, deps.auth)
  if (!session) return null
  return {
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role ?? DEFAULT_ROLE,
    permissions: session.permissions,
    clientId: session.session.grantClientId ?? null,
  }
}

/**
 * Resolves the collab identity from the upgrade request; a presented access token is
 * authoritative and throws when verification fails. Machine clients edit as their
 * service identity, within their grant.
 */
export async function resolveCollabContext(
  request: CredentialRequest,
  deps: CollabAuthDeps,
) {
  const claims = await verifiedAccessClaims(request, deps.auth)
  const context = claims
    ? await activeBearerIdentity(claims, deps.pool)
    : await contextFromSession(request.headers, deps)
  if (!context) return null

  // A cached room hands over the draft on sync without re-running any RLS
  // query, so read access must be checked here; `readOnly` governs writing only.
  if (!context.permissions.includes('content_read')) return null
  return context
}

export function collabReadOnly(context: CollabContext) {
  return !context.permissions.includes('content_write')
}
