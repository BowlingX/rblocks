import type { Pool } from 'pg'

import { hashClientSecret } from '../oauth-secret.js'
import { generateClientSecret } from './create-client.js'

/** Null when the client does not exist or is a public client without a secret. */
export async function rotateClientSecret(pool: Pool, clientId: string) {
  const clientSecret = generateClientSecret()
  const { rowCount } = await pool.query(
    `update app_auth."oauthClient"
     set "clientSecret" = $1, "updatedAt" = now()
     where "clientId" = $2 and coalesce("tokenEndpointAuthMethod", '') <> 'none'`,
    [await hashClientSecret(clientSecret), clientId],
  )
  return rowCount ? clientSecret : null
}
