import type { Pool } from 'pg'

import type { RoleName } from '../permissions.js'

/** Shell-side escape hatch; the GraphQL mutation carries the self and last-admin checks. */
export async function setUserRoleByEmail(
  pool: Pool,
  email: string,
  role: RoleName,
) {
  const { rows } = await pool.query<{ id: string; role: string | null }>(
    `with previous as (
       select id, role from app_auth."user" where email = $1 and role is distinct from 'service'
     )
     update app_auth."user" u set role = $2, "updatedAt" = now()
     from previous where u.id = previous.id
     returning u.id, previous.role`,
    [email, role],
  )
  const row = rows[0]
  return row ? { userId: row.id, previousRole: row.role } : null
}
