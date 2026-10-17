import type { PoolClient } from 'pg'

import {
  appPermissionsForRole,
  type RoleName,
} from '@rblocks/backend/lib/permissions'
import { withActor } from '@rblocks/backend/lib/pg-actor'
import { pool } from '@rblocks/backend/pg/pool'

export interface SeedActor {
  userId: string
  email: string
  name: string
  role: RoleName
  /** The OAuth client the actor works through; null for a first-party session. */
  clientId: string | null
}

/**
 * Owner SQL with the actor's claims, for the few writes the API has no surface for
 * (copied asset objects, identity provider sign-ins). Row level security does not apply.
 */
export function asActor<T>(
  actor: SeedActor,
  body: (client: PoolClient) => Promise<T>,
) {
  return withActor(pool, actor, async (client) => {
    await client.query(
      `select set_config('jwt.claims.permissions', $1, true),
              set_config('jwt.claims.role', $2, true)`,
      [appPermissionsForRole(actor.role).join(' '), actor.role],
    )
    return body(client)
  })
}
