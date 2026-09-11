import type { Pool } from 'pg'

export interface AuthSettings {
  passwordSignInEnabled: boolean
}

export async function readAuthSettings(pool: Pool): Promise<AuthSettings> {
  const { rows } = await pool.query<{ password_sign_in_enabled: boolean }>(
    'select password_sign_in_enabled from app_private.auth_settings',
  )
  return { passwordSignInEnabled: rows[0]!.password_sign_in_enabled }
}

/** Shell-side switch; the lockout trigger still refuses turning password sign-in off unsafely. */
export async function setPasswordSignIn(pool: Pool, enabled: boolean) {
  await pool.query(
    `update app_private.auth_settings
     set password_sign_in_enabled = $1, updated_at = now(), updated_by = null`,
    [enabled],
  )
}
