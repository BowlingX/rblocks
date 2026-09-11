import { formatRows, reportError } from '@rblocks/cli-kit'

import { PROG } from '#cli/lib/prog.js'
import { RBLOCKS_VERSION } from '#version.js'

interface CliModule {
  help: string
  run: (argv: string[]) => Promise<void>
}

const commands: Record<
  string,
  { description: string; load: () => Promise<CliModule> }
> = {
  migrate: {
    description:
      'Apply committed database migrations (--current also applies migrations/current)',
    load: () => import('#cli/migrate.js'),
  },
  'create-user': {
    description: 'Create a verified user with role and password',
    load: () => import('#cli/create-user.js'),
  },
  'create-oauth-client': {
    description: 'Create a client_credentials OAuth client (secret shown once)',
    load: () => import('#cli/create-oauth-client.js'),
  },
  'set-role': {
    description: 'Change the role of an existing user (recovery path)',
    load: () => import('#cli/set-role.js'),
  },
  'auth-settings': {
    description: 'Show or change login settings (password sign-in on|off)',
    load: () => import('#cli/auth-settings.js'),
  },
  'reset-jwks': {
    description:
      'Delete the JWT signing keys (run after changing BETTER_AUTH_SECRET)',
    load: () => import('#cli/reset-jwks.js'),
  },
}

function usageText() {
  const lines = formatRows(
    Object.entries(commands).map(
      ([name, { description }]): [string, string] => [name, description],
    ),
  )
  return [
    `Usage: ${PROG} <command> [options]`,
    '',
    'Commands:',
    ...lines,
    '',
    'Options:',
    '  --version, -V  Print the running version',
    '',
    `Run \`${PROG} <command> --help\` for command usage.`,
  ].join('\n')
}

const [name, ...argv] = process.argv.slice(2)
const wantsHelp = name === 'help'

if (name === '--version' || name === '-V') {
  console.log(RBLOCKS_VERSION)
  process.exit(0)
}

if (
  !name ||
  name === '--help' ||
  name === '-h' ||
  (wantsHelp && argv.length === 0)
) {
  console.log(usageText())
  process.exit(0)
}

const target = wantsHelp ? (argv[0] ?? '') : name
const entry = commands[target]

if (!entry) {
  console.error(usageText())
  process.exit(1)
}

const mod = await entry.load()

if (wantsHelp || argv.includes('--help') || argv.includes('-h')) {
  console.log(mod.help)
  process.exit(0)
}

try {
  await mod.run(argv)
} catch (error) {
  process.exit(reportError(error, `${PROG} ${target} --help`))
}
