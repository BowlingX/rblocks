import {
  formatRows,
  missingFlagsError,
  parseCliArgs,
  splitList,
  UsageError,
} from '@rblocks/cli-kit'
import * as z from 'zod'

export const PROG = 'create-rblocks'

export const PACKAGE_MANAGERS = ['pnpm', 'npm', 'yarn'] as const

export type PackageManager = (typeof PACKAGE_MANAGERS)[number]

interface Option {
  type: 'string' | 'boolean'
  help: string
  multiple?: true
  short?: string
  env?: false
}

const OPTIONS = {
  'admin-email': { type: 'string', help: 'Admin account email' },
  'admin-password': { type: 'string', help: 'Admin account password' },
  'oauth-client-id': { type: 'string', help: 'Machine client id' },
  with: {
    type: 'string',
    multiple: true,
    help: 'Optional feature, repeatable (comma-separated in the environment)',
  },
  input: {
    type: 'string',
    multiple: true,
    help: 'Feature input as NAME=value, repeatable (or RBLOCKS_<NAME>)',
    env: false,
  },
  'package-manager': { type: 'string', help: 'pnpm, npm or yarn' },
  'backend-image': { type: 'string', help: 'Backend image reference' },
  'skip-install': { type: 'boolean', help: 'Do not install dependencies' },
  'skip-docker': {
    type: 'boolean',
    help: 'Do not start or provision Docker',
  },
  'skip-git': {
    type: 'boolean',
    help: 'Do not create a git repository',
  },
  'no-interaction': { type: 'boolean', help: 'Never prompt' },
  version: {
    type: 'boolean',
    short: 'V',
    help: 'Print the version',
    env: false,
  },
  help: { type: 'boolean', short: 'h', help: 'Print this help', env: false },
} satisfies Record<string, Option>

type Flag = keyof typeof OPTIONS

const FLAGS = Object.keys(OPTIONS) as Flag[]

const flag = z.union([z.boolean(), z.stringbool()]).default(false)

const InputPairs = z
  .array(z.string().regex(/^[A-Z][A-Z0-9_]*=/u, 'Expected NAME=value'))
  .default([])
  .transform((pairs) =>
    Object.fromEntries(
      pairs.map((pair) => {
        const at = pair.indexOf('=')
        return [pair.slice(0, at), pair.slice(at + 1)]
      }),
    ),
  )

const AdminEmail = z.email('Invalid admin email')

const AdminPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')

const AdminInput = z.object({
  adminEmail: AdminEmail,
  adminPassword: AdminPassword,
})

export interface Admin {
  email: string
  password: string
}

const Input = z.object({
  dir: z.string().min(1).optional(),
  adminEmail: AdminEmail.optional(),
  adminPassword: AdminPassword.optional(),
  oauthClientId: z
    .string()
    .regex(
      /^[a-z0-9][a-z0-9._-]{1,62}$/u,
      '--oauth-client-id takes 2 to 63 lowercase letters, digits, ".", "_" or "-"',
    )
    .optional(),
  with: z
    .union([z.array(z.string().min(1)), z.string().transform(splitList)])
    .default([]),
  input: InputPairs,
  packageManager: z.enum(PACKAGE_MANAGERS).optional(),
  backendImage: z
    .string()
    .regex(/^[\w.\-/:@]+$/u, '--backend-image takes an image reference')
    .optional(),
  skipInstall: flag,
  skipDocker: flag,
  skipGit: flag,
  noInteraction: flag,
  version: flag,
  help: flag,
})

export type CliInput = z.infer<typeof Input>

export function envName(name: string) {
  return `RBLOCKS_${name.toUpperCase().replaceAll('-', '_')}`
}

function camelCase(name: string) {
  return name.replaceAll(/-(\w)/gu, (_, letter: string) => letter.toUpperCase())
}

function helpRow(name: Flag): [string, string] {
  const option: Option = OPTIONS[name]
  const usage = `--${name}${option.type === 'string' ? ' <value>' : ''}`
  const env = option.env === false ? '' : ` (${envName(name)})`
  return [usage, `${option.help}${env}`]
}

export const help = `Usage: ${PROG} [dir] [options]

Scaffold a rblocks site into <dir>, install its dependencies, commit it to a
new git repository, start the Docker stack, migrate the database, and create
the admin account and OAuth client. Every prompt has a flag and an environment
variable for unattended runs.

Options:
${formatRows(FLAGS.map((name) => helpRow(name))).join('\n')}
`

function usageErrorOf(error: z.ZodError) {
  return new UsageError(z.prettifyError(error))
}

export function parseInput(
  argv: string[],
  env: NodeJS.ProcessEnv = process.env,
): CliInput {
  const { values, positionals } = parseCliArgs({
    args: argv,
    allowPositionals: true,
    options: OPTIONS,
  })
  if (positionals.length > 1) {
    throw new UsageError(
      `Unexpected arguments: ${positionals.slice(1).join(' ')}`,
    )
  }
  const fromEnv = (name: Flag) =>
    (OPTIONS[name] as Option).env === false ? undefined : env[envName(name)]
  const result = Input.safeParse({
    dir: positionals[0],
    ...Object.fromEntries(
      FLAGS.map((name) => [camelCase(name), values[name] ?? fromEnv(name)]),
    ),
  })
  if (!result.success) throw usageErrorOf(result.error)
  return result.data
}

export function missingInputs(input: CliInput) {
  const missing: string[] = []
  if (!input.dir) missing.push('<dir> (first argument)')
  if (input.skipDocker) return missing
  if (!input.adminEmail) {
    missing.push(`--admin-email (or ${envName('admin-email')})`)
  }
  if (!input.adminPassword) {
    missing.push(`--admin-password (or ${envName('admin-password')})`)
  }
  return missing
}

export function assertComplete(
  input: CliInput,
  missingElsewhere: string[] = [],
) {
  const missing = [...missingInputs(input), ...missingElsewhere]
  if (missing.length > 0) throw missingFlagsError(missing)
}

export function passwordProblem(password: string) {
  const result = AdminPassword.safeParse(password)
  return result.success ? null : z.prettifyError(result.error)
}

export function requireAdmin(
  input: Pick<CliInput, 'adminEmail' | 'adminPassword'>,
) {
  const result = AdminInput.safeParse(input)
  if (!result.success) throw usageErrorOf(result.error)
  return { email: result.data.adminEmail, password: result.data.adminPassword }
}
