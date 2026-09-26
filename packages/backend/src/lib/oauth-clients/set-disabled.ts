import type { Pool } from 'pg'

/** Disabling also revokes the client's outstanding tokens; false when no client has this id. */
export async function setOauthClientDisabled(
  pool: Pool,
  clientId: string,
  disabled: boolean,
) {
  const { rows } = await pool.query<{ found: boolean }>(
    `select app_private.set_oauth_client_disabled_row($1, $2) as found`,
    [clientId, disabled],
  )
  return rows[0]?.found === true
}
