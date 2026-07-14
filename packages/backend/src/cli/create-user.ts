import type { CreateUserResult } from '../lib/users/create-user.js'

import { DEFAULT_ROLE, type RoleName, roles } from '../lib/permissions.js'
import {
  isInteractive,
  promptSecretTwice,
  promptText,
  readStdin,
} from './lib/prompt.js'
import {
  missingFlagsError,
  parseCliArgs,
  PROG,
  UsageError,
} from './lib/usage.js'

const ROLE_NAMES = Object.keys(roles).join(', ')

export const help = `Usage: ${PROG} create-user [options]

Create a user with a verified email, role, and password.
Prompts for missing values when run in an interactive terminal.

Options:
  --email <email>     Email address used for sign-in
  --role <role>       One of: ${ROLE_NAMES} (default: ${DEFAULT_ROLE})
  --name <name>       Display name (default: email local part)
  --password <value>  Password as argument; prefer --password-stdin.
                      Useful with container args env expansion, e.g.
                      --password "$(ADMIN_PASSWORD)" in a Kubernetes job
  --password-stdin    Read the password from stdin
  --exists-ok         Exit successfully if the user already exists

Requires the full backend environment (database and auth configuration).

Examples:
  ${PROG} create-user
  printf '%s' "$PASSWORD" | ${PROG} create-user --email admin@example.com --role admin --password-stdin
`

export interface CreateUserFlags {
  email?: string | undefined
  role?: string | undefined
  name?: string | undefined
  password?: string | undefined
  passwordStdin: boolean
  existsOk: boolean
}

interface UserIdentity {
  email: string
  role: RoleName
  name: string
}

function isRoleName(value: string): value is RoleName {
  return value in roles
}

export function resolveRole(role?: string): RoleName {
  const value = role ?? DEFAULT_ROLE
  if (!isRoleName(value)) {
    throw new UsageError(`Invalid role "${value}". Valid roles: ${ROLE_NAMES}`)
  }
  return value
}

function localPart(email: string): string {
  return email.split('@')[0] || email
}

export function requiredIdentity(flags: CreateUserFlags): UserIdentity {
  const { email } = flags
  const missing: string[] = []
  if (!email) missing.push('--email')
  if (!flags.password && !flags.passwordStdin) {
    missing.push('--password-stdin (or --password)')
  }
  if (email && missing.length === 0) {
    return {
      email,
      role: resolveRole(flags.role),
      name: flags.name || localPart(email),
    }
  }
  throw missingFlagsError(missing)
}

async function promptIdentity(flags: CreateUserFlags): Promise<UserIdentity> {
  const email = flags.email ?? (await promptText('Email'))
  if (!email) throw new UsageError('Email must not be empty')
  const role = resolveRole(
    flags.role ?? (await promptText('Role', DEFAULT_ROLE)),
  )
  const name =
    (flags.name ?? (await promptText('Name', localPart(email)))) ||
    localPart(email)
  return { email, role, name }
}

async function resolvePassword(
  flags: CreateUserFlags,
  interactive: boolean,
): Promise<string> {
  const password = flags.passwordStdin
    ? readStdin()
    : (flags.password ??
      (interactive ? await promptSecretTwice('Password') : ''))
  if (!password) throw new UsageError('Password must not be empty')
  return password
}

function printResult(
  result: CreateUserResult,
  identity: UserIdentity,
  existsOk: boolean,
): void {
  if (result.created) {
    console.log(
      `Created user ${identity.email} (${result.userId}) with role ${identity.role}`,
    )
    return
  }
  if (!existsOk) {
    throw new Error(`User ${identity.email} already exists (${result.userId})`)
  }
  console.log(
    `User ${identity.email} already exists (${result.userId}); nothing to do`,
  )
}

export async function run(argv: string[]): Promise<void> {
  const { values } = parseCliArgs({
    args: argv,
    options: {
      email: { type: 'string' },
      role: { type: 'string' },
      name: { type: 'string' },
      password: { type: 'string' },
      'password-stdin': { type: 'boolean' },
      'exists-ok': { type: 'boolean' },
    },
  })

  if (values.password !== undefined && values['password-stdin']) {
    throw new UsageError('Use either --password or --password-stdin, not both')
  }

  const flags: CreateUserFlags = {
    email: values.email,
    role: values.role,
    name: values.name,
    password: values.password,
    passwordStdin: values['password-stdin'] === true,
    existsOk: values['exists-ok'] === true,
  }

  const interactive = isInteractive()
  const identity = interactive
    ? await promptIdentity(flags)
    : requiredIdentity(flags)

  const [{ auth }, { authPool }, { createVerifiedUser }] = await Promise.all([
    import('#lib/auth.js'),
    import('#pg/pool.js'),
    import('#lib/users/create-user.js'),
  ])

  try {
    const password = await resolvePassword(flags, interactive)
    const result = await createVerifiedUser(auth, { ...identity, password })
    printResult(result, identity, flags.existsOk)
  } finally {
    await authPool.end()
  }
}
