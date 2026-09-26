import {
  ConflictError,
  exclusiveFlagsError,
  isInteractive,
  missingFlagsError,
  oneOfError,
  parseCliArgs,
  promptSecretTwice,
  promptText,
  readStdin,
  status,
  UsageError,
} from '@rblocks/cli-kit'

import { DEFAULT_ROLE, type RoleName, roles } from '#lib/permissions.js'
import {
  type CreateUserInput,
  type CreateUserResult,
  createVerifiedUser,
} from '#lib/users/create-user.js'
import { localPart } from '#lib/users/local-part.js'

import { withAuth } from '../lib/db.js'
import { PROG } from '../lib/prog.js'

const ROLE_NAMES = Object.keys(roles)

export const help = `Usage: ${PROG} user create [options]

Create a user with a verified email, role, and password.
Prompts for missing values when run in an interactive terminal.
Fails with exit code 3 if the email is already taken, unless --exists-ok is given.

Options:
  --email <email>     Email address used for sign-in
  --role <role>       One of: ${ROLE_NAMES.join(', ')} (default: ${DEFAULT_ROLE})
  --name <name>       Display name (default: email local part)
  --password <value>  Password as argument; prefer --password-stdin.
                      Useful with container args env expansion, e.g.
                      --password "$(ADMIN_PASSWORD)" in a Kubernetes job
  --password-stdin    Read the password from stdin
  --exists-ok         Exit successfully if the user already exists

Requires the full backend environment (database and auth configuration).

Examples:
  ${PROG} user create
  printf '%s' "$PASSWORD" | ${PROG} user create --email admin@example.com --role admin --password-stdin
`

export interface CreateUserFlags {
  email?: string | undefined
  role?: string | undefined
  name?: string | undefined
  password?: string | undefined
  passwordStdin: boolean
  existsOk: boolean
}

type UserIdentity = Omit<CreateUserInput, 'password'>

function isRoleName(value: string): value is RoleName {
  return value in roles
}

export function resolveRole(role?: string) {
  const value = role ?? DEFAULT_ROLE
  if (!isRoleName(value)) throw oneOfError('--role', ROLE_NAMES)
  return value
}

export function requiredIdentity(flags: CreateUserFlags) {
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

async function promptIdentity(flags: CreateUserFlags) {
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

async function resolvePassword(flags: CreateUserFlags, interactive: boolean) {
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
) {
  if (result.created) {
    status(
      `Created user ${identity.email} (${result.userId}) with role ${identity.role}`,
    )
    return
  }
  if (!existsOk) {
    throw new ConflictError(
      `User ${identity.email} already exists (${result.userId})`,
    )
  }
  status(
    `User ${identity.email} already exists (${result.userId}); nothing to do`,
  )
}

export async function run(argv: string[]) {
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
    throw exclusiveFlagsError(['--password', '--password-stdin'])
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
  const password = await resolvePassword(flags, interactive)

  await withAuth(async (auth, authPool) => {
    const result = await createVerifiedUser(auth, authPool, {
      ...identity,
      password,
    })
    printResult(result, identity, flags.existsOk)
  })
}
