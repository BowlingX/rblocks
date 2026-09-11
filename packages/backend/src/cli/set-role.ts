import { missingFlagsError, parseCliArgs } from '@rblocks/cli-kit'

import { resolveRole } from './create-user.js'
import { PROG } from './lib/prog.js'

export const help = `Usage: ${PROG} set-role --email <email> --role <role>

Change a user's role from the shell, for example to restore an admin.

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
  const [{ authPool }, { setUserRoleByEmail }] = await Promise.all([
    import('#pg/pool.js'),
    import('#lib/users/set-role.js'),
  ])
  try {
    const result = await setUserRoleByEmail(authPool, email, role)
    if (!result) throw new Error(`No user with email ${email}`)
    console.log(
      `Changed role of ${email} (${result.userId}) from ${result.previousRole ?? 'none'} to ${role}`,
    )
  } finally {
    await authPool.end()
  }
}
