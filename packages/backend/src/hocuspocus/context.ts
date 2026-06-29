import type { auth } from '../lib/auth.js'

type Session = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>

export interface CollabContext {
  session: Session
}

export type CollabActor = Pick<
  Session['user'],
  'id' | 'email' | 'name' | 'role'
> & {
  /** Space-separated form of `session.permissions`, as carried in jwt.claims. */
  permissions: string | null
}

/**
 * Builds a {@link CollabContext} for an actor acting on behalf of a user
 */
export function collabContextFromActor(actor: CollabActor): CollabContext {
  return {
    session: {
      user: {
        id: actor.id,
        email: actor.email,
        name: actor.name,
        role: actor.role,
      },
      permissions: actor.permissions ? actor.permissions.split(' ') : [],
    },
  } as unknown as CollabContext
}
