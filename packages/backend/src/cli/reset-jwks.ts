import { parseCliArgs, status } from '@rblocks/cli-kit'

import { resetJwks } from '#lib/jwks/reset-jwks.js'

import { withAuthPool } from './lib/db.js'
import { PROG } from './lib/prog.js'

export const help = `Usage: ${PROG} reset-jwks

Delete the stored JWT signing keys. The server mints a new key pair when it
next issues a token; restart it so tokens signed with the old keys stop
validating immediately.
Run this after changing BETTER_AUTH_SECRET, which encrypts the stored private keys.

Requires the full backend environment (database configuration).
`

export async function run(argv: string[]) {
  parseCliArgs({ args: argv, options: {} })
  await withAuthPool(async (authPool) => {
    const removed = await resetJwks(authPool)
    status(`Removed ${removed} JWT signing key(s)`)
  })
}
