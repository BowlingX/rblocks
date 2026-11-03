import type { Permission } from '@rblocks/core/cms/static'

import { DEFAULT_ROLE } from '../lib/permissions.js'

/**
 * The identity a collaboration connection acts as. Flat by design: this is
 * exactly what `openUserTxn` turns into `jwt.claims.*`, so both the session
 * and the bearer path can produce it without pretending to be a better-auth
 * `Session`.
 */
export interface CollabContext {
  userId: string
  email: string
  name: string
  role: string
  permissions: readonly Permission[]
  /** The OAuth client acting on the user's behalf, or the app a session was handed off from; null for a session signed in to directly. */
  clientId: string | null
}

export interface CollabActor {
  id: string
  email?: string | null
  name?: string | null
  role?: string | null
  /** Space-separated form of `session.permissions`, as carried in jwt.claims. */
  permissions: string | null
  clientId?: string | null
}

export function collabContextFromActor(actor: CollabActor) {
  return {
    userId: actor.id,
    email: actor.email ?? '',
    name: actor.name ?? '',
    role: actor.role ?? DEFAULT_ROLE,
    permissions: actor.permissions
      ? (actor.permissions.split(' ') as Permission[])
      : [],
    clientId: actor.clientId ?? null,
  }
}
