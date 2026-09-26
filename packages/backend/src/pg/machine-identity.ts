import type { Pool } from 'pg'

/** Null once the client is deleted or disabled, or its service identity is banned. */
export async function currentMachineIdentity(pool: Pool, clientId: string) {
  const { rows } = await pool.query<{ name: string; scopes: string[] | null }>(
    `select u.name, c."clientCredentialsScopes" as scopes
       from app_auth."oauthClient" c
       join app_auth."user" u on u.id = c."clientId" and u.role = 'service'
      where c."clientId" = $1
        and not coalesce(c.disabled, false)
        and not app_private.user_is_banned(u.banned, u."banExpires")`,
    [clientId],
  )
  const row = rows[0]
  return row ? { name: row.name, scopes: row.scopes ?? [] } : null
}
