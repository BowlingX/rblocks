import { parseCliArgs, UsageError } from '@rblocks/cli-kit'

import { PROG } from './lib/prog.js'

export const help = `Usage: ${PROG} auth-settings [--password-sign-in on|off] [--json]

Show the site login settings, or switch email and password sign-in on or off.
Switching it off is refused while no admin could still sign in through an
identity provider; switching it on always works and is the recovery path.

Options:
  --password-sign-in <on|off>  Enable or disable email and password sign-in
  --json                       Print the settings as JSON

Requires the full backend environment (database configuration).
`

export interface AuthSettingsFlags {
  passwordSignIn?: boolean
  json: boolean
}

export function parseAuthSettingsArgs(argv: string[]): AuthSettingsFlags {
  const { values } = parseCliArgs({
    args: argv,
    options: {
      'password-sign-in': { type: 'string' },
      json: { type: 'boolean' },
    },
  })
  const raw = values['password-sign-in']
  if (raw !== undefined && raw !== 'on' && raw !== 'off') {
    throw new UsageError('--password-sign-in expects "on" or "off"')
  }
  return {
    ...(raw === undefined ? {} : { passwordSignIn: raw === 'on' }),
    json: values.json === true,
  }
}

interface SettingsRow {
  password_sign_in_enabled: boolean
  blockers: string[]
}

export async function run(argv: string[]) {
  const flags = parseAuthSettingsArgs(argv)
  const [{ authPool }, { setPasswordSignIn }] = await Promise.all([
    import('#pg/pool.js'),
    import('#lib/auth-settings.js'),
  ])
  try {
    if (flags.passwordSignIn !== undefined) {
      await setPasswordSignIn(authPool, flags.passwordSignIn)
    }
    const { rows } = await authPool.query<SettingsRow>(
      `select password_sign_in_enabled, app_private.password_sign_in_blockers()::text[] as blockers
       from app_private.auth_settings`,
    )
    const row = rows[0]!
    if (flags.json) {
      console.log(
        JSON.stringify({
          passwordSignInEnabled: row.password_sign_in_enabled,
          passwordSignInBlockers: row.blockers,
        }),
      )
      return
    }
    console.log(
      `Password sign-in: ${row.password_sign_in_enabled ? 'on' : 'off'}` +
        (row.blockers.length > 0
          ? ` (cannot be switched off: ${row.blockers.join(', ')})`
          : ''),
    )
  } finally {
    await authPool.end()
  }
}
