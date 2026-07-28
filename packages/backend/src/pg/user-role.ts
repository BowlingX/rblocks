import type { Pool } from 'pg'

import { DEFAULT_ROLE, isRoleName, type RoleName } from '../lib/permissions.js'

export interface UserIdentity {
  role: RoleName
  email: string
  name: string
}

// Null when the user no longer exists or is banned.
export async function currentUserIdentity(
  pool: Pool,
  userId: string,
): Promise<UserIdentity | null> {
  const { rows } = await pool.query<{
    role: string | null
    email: string | null
    name: string | null
    banned: boolean
  }>(
    `select role, email, name, coalesce(banned, false) as banned
       from app_auth."user"
      where id = $1`,
    [userId],
  )
  const row = rows[0]
  if (!row || row.banned) return null
  return {
    role: row.role && isRoleName(row.role) ? row.role : DEFAULT_ROLE,
    email: row.email ?? '',
    name: row.name ?? '',
  }
}

export async function currentUserRole(
  pool: Pool,
  userId: string,
): Promise<RoleName | null> {
  const identity = await currentUserIdentity(pool, userId)
  return identity?.role ?? null
}
