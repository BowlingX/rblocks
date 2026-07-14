import { messageOf, PROG, UsageError } from '#cli/lib/usage.js'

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
      'Apply committed and current (uncommitted) database migrations',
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
}

function usageText(): string {
  const width = Math.max(...Object.keys(commands).map((name) => name.length))
  const lines = Object.entries(commands).map(
    ([name, { description }]) => `  ${name.padEnd(width)}  ${description}`,
  )
  return [
    `Usage: ${PROG} <command> [options]`,
    '',
    'Commands:',
    ...lines,
    '',
    `Run \`${PROG} <command> --help\` for command usage.`,
  ].join('\n')
}

const [name, ...argv] = process.argv.slice(2)
const wantsHelp = name === 'help'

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
  if (error instanceof UsageError) {
    console.error(error.message)
    console.error(`Run \`${PROG} ${target} --help\` for usage.`)
    process.exit(2)
  }
  console.error(messageOf(error))
  process.exit(1)
}
