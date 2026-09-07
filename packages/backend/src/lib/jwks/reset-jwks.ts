import type { Pool } from 'pg'

export async function resetJwks(pool: Pool) {
  const { rowCount } = await pool.query('delete from app_auth."jwks"')
  return rowCount ?? 0
}
