import type { Pool } from 'pg'

import { generateClientSecret } from '../oauth-ids.js'
import { hashClientSecret } from '../oauth-secret.js'
import { type Actor, withActor } from '../pg-actor.js'

export type SecretRotation =
  | { status: 'rotated'; clientSecret: string }
  | { status: 'not_found' }
  | { status: 'no_secret' }

/** Public and `private_key_jwt` clients hold no secret, so they report `no_secret`. */
export async function rotateClientSecret(
  pool: Pool,
  clientId: string,
  actor?: Actor | null,
): Promise<SecretRotation> {
  const clientSecret = generateClientSecret()
  const hashedSecret = await hashClientSecret(clientSecret)

  return withActor(pool, actor, async (client) => {
    const { rowCount } = await client.query(
      `update app_auth."oauthClient"
       set "clientSecret" = $1, "updatedAt" = now()
       where "clientId" = $2 and "clientSecret" is not null`,
      [hashedSecret, clientId],
    )
    if (rowCount) return { status: 'rotated', clientSecret }
    const { rows } = await client.query(
      `select 1 from app_auth."oauthClient" where "clientId" = $1`,
      [clientId],
    )
    return { status: rows.length > 0 ? 'no_secret' : 'not_found' }
  })
}
