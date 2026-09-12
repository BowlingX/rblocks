import { missingFlagsError, parseCliArgs, status } from '@rblocks/cli-kit'

import { withAuthPool } from '../lib/db.js'
import { PROG } from '../lib/prog.js'

/** `enable` and `disable` differ only in the value they write. */
export function toggleCommand(enabled: boolean) {
  const verb = enabled ? 'enable' : 'disable'
  const help = `Usage: ${PROG} identity-provider ${verb} --provider-id <id>

${enabled ? 'Offers the provider on the sign-in screen again.' : 'Hides the provider from the sign-in screen and refuses sign-in through it. Accounts linked to it are kept.'}
${enabled ? '' : 'Refused while password sign-in is off and this is the last provider an admin could sign in with.\n'}
Requires the full backend environment (database configuration).
`

  async function run(argv: string[]) {
    const { values } = parseCliArgs({
      args: argv,
      options: { 'provider-id': { type: 'string' } },
    })
    const providerId = values['provider-id']
    if (!providerId) throw missingFlagsError(['--provider-id'])
    const { setIdentityProviderEnabled } =
      await import('#lib/sso/identity-providers.js')

    await withAuthPool(async (pool) => {
      const found = await setIdentityProviderEnabled(pool, providerId, enabled)
      if (!found)
        throw new Error(`No identity provider with id "${providerId}"`)
      status(`Identity provider ${providerId} is now ${verb}d`)
    })
  }

  return { help, run }
}
