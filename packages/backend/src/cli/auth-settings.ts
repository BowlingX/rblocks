import { parseCliArgs, UsageError } from '@rblocks/cli-kit'

import type { AuthSettings } from '#lib/auth-settings.js'

import { PROG } from './lib/prog.js'

export const help = `Usage: ${PROG} auth-settings [--password-sign-in on|off] [--second-factor on|off] [--passkey-sign-in on|off] [--json]

Show the site login settings, or change them.
Switching password sign-in off is refused while no admin could still sign in
through an identity provider; switching it on always works and is the
recovery path. Requiring a second factor from here skips the check the editor
applies, so make sure an admin has one first.

Options:
  --password-sign-in <on|off>  Enable or disable email and password sign-in
  --second-factor <on|off>     Require an authenticator app or passkey for password accounts
  --passkey-sign-in <on|off>   Enable or disable passkeys
  --json                       Print the settings as JSON

Requires the full backend environment (database configuration).
`

export interface AuthSettingsFlags {
  patch: Partial<AuthSettings>
  json: boolean
}

function parseSwitch(flag: string, raw: string | undefined) {
  if (raw === undefined) return
  if (raw !== 'on' && raw !== 'off') {
    throw new UsageError(`--${flag} expects "on" or "off"`)
  }
  return raw === 'on'
}

function definedOnly(patch: Partial<AuthSettings>) {
  return Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined),
  )
}

export function parseAuthSettingsArgs(argv: string[]) {
  const { values } = parseCliArgs({
    args: argv,
    options: {
      'password-sign-in': { type: 'string' },
      'second-factor': { type: 'string' },
      'passkey-sign-in': { type: 'string' },
      json: { type: 'boolean' },
    },
  })
  return {
    patch: definedOnly({
      passwordSignInEnabled: parseSwitch(
        'password-sign-in',
        values['password-sign-in'],
      ),
      secondFactorRequired: parseSwitch(
        'second-factor',
        values['second-factor'],
      ),
      passkeySignInEnabled: parseSwitch(
        'passkey-sign-in',
        values['passkey-sign-in'],
      ),
    }),
    json: values.json === true,
  }
}

const onOff = (value: boolean) => (value ? 'on' : 'off')

export async function run(argv: string[]) {
  const flags = parseAuthSettingsArgs(argv)
  const [{ authPool }, { readAuthSettingsReport, updateAuthSettings }] =
    await Promise.all([import('#pg/pool.js'), import('#lib/auth-settings.js')])
  try {
    await updateAuthSettings(authPool, flags.patch)
    const report = await readAuthSettingsReport(authPool)
    if (flags.json) {
      console.log(JSON.stringify(report))
      return
    }
    const { passwordSignInBlockers: blockers } = report
    console.log(
      `Password sign-in: ${onOff(report.passwordSignInEnabled)}` +
        (blockers.length > 0
          ? ` (cannot be switched off: ${blockers.join(', ')})`
          : ''),
    )
    console.log(`Second factor required: ${onOff(report.secondFactorRequired)}`)
    console.log(`Passkey sign-in: ${onOff(report.passkeySignInEnabled)}`)
  } finally {
    await authPool.end()
  }
}
