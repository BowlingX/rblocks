import type { Pool, PoolClient } from 'pg'

type Queryable = Pick<Pool | PoolClient, 'query'>

export interface AuthSettings {
  passwordSignInEnabled: boolean
  secondFactorRequired: boolean
  passkeySignInEnabled: boolean
}

interface SettingsRow {
  password_sign_in_enabled: boolean
  second_factor_required: boolean
  passkey_sign_in_enabled: boolean
}

const SETTINGS_COLUMNS =
  'password_sign_in_enabled, second_factor_required, passkey_sign_in_enabled'

const toSettings = (row: SettingsRow): AuthSettings => ({
  passwordSignInEnabled: row.password_sign_in_enabled,
  secondFactorRequired: row.second_factor_required,
  passkeySignInEnabled: row.passkey_sign_in_enabled,
})

export async function readAuthSettings(pool: Queryable) {
  const { rows } = await pool.query<SettingsRow>(
    `select ${SETTINGS_COLUMNS} from app_private.auth_settings`,
  )
  return toSettings(rows[0]!)
}

/** The settings plus why password sign-in cannot be switched off; for the CLI's report. */
export async function readAuthSettingsReport(pool: Queryable) {
  const { rows } = await pool.query<SettingsRow & { blockers: string[] }>(
    `select ${SETTINGS_COLUMNS},
            app_private.password_sign_in_blockers()::text[] as blockers
     from app_private.auth_settings`,
  )
  const row = rows[0]!
  return { ...toSettings(row), passwordSignInBlockers: row.blockers }
}

/** Shell-side switches; the lockout trigger still refuses turning password sign-in off unsafely. */
export async function updateAuthSettings(
  pool: Queryable,
  patch: Partial<AuthSettings>,
) {
  await pool.query(
    `update app_private.auth_settings
     set password_sign_in_enabled = coalesce($1, password_sign_in_enabled),
         second_factor_required = coalesce($2, second_factor_required),
         passkey_sign_in_enabled = coalesce($3, passkey_sign_in_enabled),
         updated_at = now(),
         updated_by = null`,
    [
      patch.passwordSignInEnabled ?? null,
      patch.secondFactorRequired ?? null,
      patch.passkeySignInEnabled ?? null,
    ],
  )
}

/** Whether enforcement blocks this user until they enrol a second factor. */
export interface SecondFactorState {
  /** The user has to keep a second factor. */
  enforced: boolean
  /** Enforcement blocks the user until they enrol one. */
  pending: boolean
}

export async function secondFactorState(
  pool: Queryable,
  userId: string,
): Promise<SecondFactorState> {
  const { rows } = await pool.query<SecondFactorState>(
    `select app_private.second_factor_enforced($1) as enforced,
            app_private.second_factor_pending($1) as pending`,
    [userId],
  )
  return {
    enforced: rows[0]?.enforced ?? false,
    pending: rows[0]?.pending ?? false,
  }
}
