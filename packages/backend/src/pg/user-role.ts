import type { Pool } from 'pg'

import { DEFAULT_ROLE, isRoleName, type RoleName } from '../lib/permissions.js'

export interface UserIdentity {
  role: RoleName
  email: string
  name: string
  /** Enforcement blocks this user until they enrol a second factor. */
  secondFactorPending: boolean
  /** Scopes of the delegating client; null without one. */
  clientScopes: string[] | null
}

/**
 * Null when the user no longer exists, a ban is in force or the delegating
 * client is disabled or deleted; an expired temporary ban must not keep
 * rejecting tokens. With `issuedAt` (seconds), also null for a token issued
 * no later than the user's access or this client's grant was revoked.
 */
export async function currentUserIdentity(
  pool: Pool,
  userId: string,
  clientId: string | null = null,
  issuedAt: number | null = null,
) {
  const { rows } = await pool.query<{
    role: string | null
    email: string | null
    name: string | null
    banned: boolean
    second_factor_pending: boolean
    client_scopes: string[] | null
  }>(
    `select u.role, u.email, u.name,
            app_private.user_is_banned(u.banned, u."banExpires") as banned,
            app_private.second_factor_pending(u.id) as second_factor_pending,
            c.scopes as client_scopes
       from app_auth."user" u
       left join app_auth."oauthClient" c on c."clientId" = $2
      where u.id = $1
        and ($2::text is null or (c."clientId" is not null and not coalesce(c.disabled, false)))
        and ($3::double precision is null or (
          not exists (
            select 1 from app_private.user_access_revocation r
             where r.user_id = u.id and r.revoked_at >= to_timestamp($3)
          )
          and not exists (
            select 1 from app_private.oauth_grant_revocation g
             where g.user_id = u.id and g.client_id = $2 and g.revoked_at >= to_timestamp($3)
          )
        ))`,
    [userId, clientId, issuedAt],
  )
  const row = rows[0]
  if (!row || row.banned) return null
  return {
    role: row.role && isRoleName(row.role) ? row.role : DEFAULT_ROLE,
    email: row.email ?? '',
    name: row.name ?? '',
    secondFactorPending: row.second_factor_pending,
    clientScopes: row.client_scopes,
  }
}

export async function currentUserRole(pool: Pool, userId: string) {
  const identity = await currentUserIdentity(pool, userId)
  return identity?.role ?? null
}
