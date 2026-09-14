import { missingFlagsError, parseCliArgs, status } from '@rblocks/cli-kit'

import { setUserRoleByEmail } from '#lib/users/set-role.js'

import { withAuthPool } from '../lib/db.js'
import { PROG } from '../lib/prog.js'
import { resolveRole } from './create.js'

export const help = `Usage: ${PROG} user set-role --email <email> --role <role>

Change a user's role from the shell, for example to restore an admin.
This is the recovery path: it skips the self and last-admin checks the editor applies.

Options:
  --email <email>  Email address of the user
  --role <role>    One of: user, publisher, admin

Requires the full backend environment (database configuration).
`

export function parseSetRoleArgs(argv: string[]) {
  const { values } = parseCliArgs({
    args: argv,
    options: { email: { type: 'string' }, role: { type: 'string' } },
  })
  const { email, role } = values
  if (!email || !role) {
    throw missingFlagsError([
      ...(email ? [] : ['--email']),
      ...(role ? [] : ['--role']),
    ])
  }
  return { email, role: resolveRole(role) }
}

export async function run(argv: string[]) {
  const { email, role } = parseSetRoleArgs(argv)
  await withAuthPool(async (authPool) => {
    const result = await setUserRoleByEmail(authPool, email, role)
    if (!result) throw new Error(`No user with email ${email}`)
    status(
      `Changed role of ${email} (${result.userId}) from ${result.previousRole ?? 'none'} to ${role}`,
    )
  })
}
