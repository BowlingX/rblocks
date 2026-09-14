import type { Pool } from 'pg'

import { generateClientSecret } from '../oauth-ids.js'
import { hashClientSecret } from '../oauth-secret.js'
import { withActor } from '../pg-actor.js'

export type SecretRotation =
  | { status: 'rotated'; clientSecret: string }
  | { status: 'not_found' }
  | { status: 'public' }

/** Public clients authenticate with PKCE alone, so there is no secret to replace. */
export async function rotateClientSecret(
  pool: Pool,
  clientId: string,
  actorUserId?: string | null,
): Promise<SecretRotation> {
  const clientSecret = generateClientSecret()
  const hashedSecret = await hashClientSecret(clientSecret)

  return withActor(pool, actorUserId, async (client) => {
    const { rowCount } = await client.query(
      `update app_auth."oauthClient"
       set "clientSecret" = $1, "updatedAt" = now()
       where "clientId" = $2 and coalesce("tokenEndpointAuthMethod", '') <> 'none'`,
      [hashedSecret, clientId],
    )
    if (rowCount) return { status: 'rotated', clientSecret }
    const { rows } = await client.query(
      `select 1 from app_auth."oauthClient" where "clientId" = $1`,
      [clientId],
    )
    return { status: rows.length > 0 ? 'public' : 'not_found' }
  })
}
