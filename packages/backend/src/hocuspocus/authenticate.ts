import type { Pool } from 'pg'

import type { auth } from '../lib/auth.js'
import type { CollabContext } from './context.js'

import { DEFAULT_ROLE } from '../lib/permissions.js'
import {
  resolveBearerIdentity,
  verifiedBearerClaims,
} from '../pg/pg-settings.js'

type AuthApi = (typeof auth)['api']

export interface CollabAuthDeps {
  auth: { api: Pick<AuthApi, 'getSession' | 'getJwks'> }
  pool: Pool
}

async function contextFromSession(
  headers: Headers,
  deps: CollabAuthDeps,
): Promise<CollabContext | null> {
  const session = await deps.auth.api.getSession({ headers })
  if (!session) return null
  return {
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role ?? DEFAULT_ROLE,
    permissions: session.permissions,
    clientId: null,
  }
}

/**
 * Resolves the identity behind a collaboration connection. Reads headers
 * directly (not Hocuspocus's post-upgrade channel) so the pre-upgrade gate
 * sees the same `Authorization: Bearer` headless clients send; browsers use
 * the session cookie instead. A presented bearer is authoritative — it never
 * falls back to a cookie — and a bearer that fails verification throws
 * rather than resolving to null.
 */
export async function resolveCollabContext(
  headers: Headers,
  deps: CollabAuthDeps,
): Promise<CollabContext | null> {
  const claims = await verifiedBearerClaims(headers, deps.auth)
  // Machine tokens have no user behind them; GraphQL admits them under
  // MACHINE_PERMISSIONS, but no one consented to them editing content in a room.
  const context = claims
    ? await resolveBearerIdentity(claims, deps.pool)
    : await contextFromSession(headers, deps)
  if (!context) return null

  // A cached room hands over the draft on sync without re-running any RLS
  // query, so read access must be checked here; `readOnly` governs writing only.
  if (!context.permissions.includes('content_read')) return null
  return context
}

export function collabReadOnly(context: CollabContext): boolean {
  return !context.permissions.includes('content_write')
}
