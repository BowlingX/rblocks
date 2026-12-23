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
  app: {
    type: 'string',
    help: 'Let the rblocks app on this Mac run the setup; copy the value from there',
    env: false,
  },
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

export interface AppAddress {
  port: number
  code: string
}

/** The port and one-time code the app chose, as `<port>-<code>`. */
const AppAddress = z
  .string()
  .regex(/^\d{4,5}-[a-z0-9]{16,64}$/u, '--app takes the value the app shows')
  .transform((value): AppAddress => {
    const [port, code = ''] = value.split('-')
    return { port: Number(port), code }
  })
  .refine(({ port }) => port >= 1024 && port <= 65_535, {
    message: '--app takes a port from 1024 to 65535',
  })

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
  /** Missing where an earlier run created the account. */
  password: string | undefined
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
  app: AppAddress.optional(),
  version: flag,
  help: flag,
})

export type CliInput = z.infer<typeof Input>

const AddInput = Input.pick({
  adminEmail: true,
  oauthClientId: true,
  input: true,
  packageManager: true,
  backendImage: true,
  skipInstall: true,
  noInteraction: true,
  help: true,
}).extend({ features: z.array(z.string().min(1)) })

export type AddInput = z.infer<typeof AddInput>

const ADD_FLAGS = FLAGS.filter((name) => camelCase(name) in AddInput.shape)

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

const optionRows = (flags: readonly Flag[]) =>
  formatRows(flags.map((name) => helpRow(name))).join('\n')

export const help = `Usage: ${PROG} [dir] [options]
       ${PROG} add <feature>... [options]

Scaffold a rblocks site into <dir>, install its dependencies, commit it to a
new git repository, start the Docker stack, migrate the database, and create
the admin account and OAuth client. Every prompt has a flag and an environment
variable for unattended runs. "add" adds features to an existing site; see
${PROG} add --help.

Options:
${optionRows(FLAGS)}
`

export const addHelp = (features: [name: string, label: string][]) =>
  `Usage: ${PROG} add <feature>... [options]

Add features to the rblocks site in the current directory. It creates new
files and extends package.json, .gitignore and README.md. A file you changed is
never overwritten.

Features:
${formatRows(features).join('\n')}

Options:
${optionRows(ADD_FLAGS)}
`

function usageErrorOf(error: z.ZodError) {
  return new UsageError(z.prettifyError(error))
}

function readFlags(
  flags: readonly Flag[],
  args: string[],
  env: NodeJS.ProcessEnv,
) {
  const options: Partial<typeof OPTIONS> = Object.fromEntries(
    flags.map((name) => [name, OPTIONS[name]]),
  )
  const { values, positionals } = parseCliArgs({
    args,
    allowPositionals: true,
    options: options as typeof OPTIONS,
  })
  const fromEnv = (name: Flag) =>
    (OPTIONS[name] as Option).env === false ? undefined : env[envName(name)]
  return {
    positionals,
    values: Object.fromEntries(
      flags.map((name) => [camelCase(name), values[name] ?? fromEnv(name)]),
    ),
  }
}

function validated<T extends z.ZodType>(schema: T, value: unknown) {
  const result = schema.safeParse(value)
  if (!result.success) throw usageErrorOf(result.error)
  return result.data
}

export function parseInput(
  argv: string[],
  env: NodeJS.ProcessEnv = process.env,
): CliInput {
  const { values, positionals } = readFlags(FLAGS, argv, env)
  if (positionals.length > 1) {
    throw new UsageError(
      `Unexpected arguments: ${positionals.slice(1).join(' ')}`,
    )
  }
  return validated(Input, { ...values, dir: positionals[0] })
}

export function parseAddInput(
  argv: string[],
  env: NodeJS.ProcessEnv = process.env,
): AddInput {
  const { values, positionals } = readFlags(ADD_FLAGS, argv, env)
  return validated(AddInput, { ...values, features: positionals })
}

export const ADMIN_EMAIL_FLAG = `--admin-email (or ${envName('admin-email')})`

export function missingInputs(
  input: CliInput,
  needsAdminEmail = !input.skipDocker,
  needsPassword = !input.skipDocker,
) {
  const missing: string[] = []
  if (!input.dir) missing.push('<dir> (first argument)')
  if (needsAdminEmail && !input.adminEmail) missing.push(ADMIN_EMAIL_FLAG)
  if (needsPassword && !input.adminPassword) {
    missing.push(`--admin-password (or ${envName('admin-password')})`)
  }
  return missing
}

export function assertComplete(
  input: CliInput,
  needsAdminEmail?: boolean,
  missingElsewhere: string[] = [],
  needsPassword?: boolean,
) {
  const missing = [
    ...missingInputs(input, needsAdminEmail, needsPassword),
    ...missingElsewhere,
  ]
  if (missing.length > 0) throw missingFlagsError(missing)
}

const problemOf = (schema: z.ZodType) => (value: string) => {
  const result = schema.safeParse(value)
  return result.success ? null : z.prettifyError(result.error)
}

export const passwordProblem = problemOf(AdminPassword)

export const emailProblem = problemOf(AdminEmail)

export function requireAdmin(
  input: Pick<CliInput, 'adminEmail' | 'adminPassword'>,
  hasAccount = false,
): Admin {
  if (hasAccount) {
    return {
      email: validated(AdminEmail, input.adminEmail),
      password: undefined,
    }
  }
  const { adminEmail, adminPassword } = validated(AdminInput, input)
  return { email: adminEmail, password: adminPassword }
}
