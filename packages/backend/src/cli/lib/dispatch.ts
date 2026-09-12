import { emit, formatRows, UsageError } from '@rblocks/cli-kit'

export interface CliModule {
  help: string
  run: (argv: string[]) => Promise<void>
}

export interface CliEntry {
  description: string
  load: () => Promise<CliModule>
}

export interface GroupSpec {
  /** Command path as it is typed, for example `rblocks user`. */
  path: string
  commands: Record<string, CliEntry>
  /** Older spellings, each mapping to the canonical command path that replaced it. */
  aliases?: Record<string, string>
  options?: readonly (readonly [string, string])[]
}

export interface CliGroup extends CliModule {
  spec: GroupSpec
}

const HELP_FLAGS = new Set(['--help', '-h'])

function groupHelp(spec: GroupSpec) {
  const aliases = Object.entries(spec.aliases ?? {})
  return [
    `Usage: ${spec.path} <command> [options]`,
    '',
    'Commands:',
    ...formatRows(
      Object.entries(spec.commands).map(
        ([name, { description }]): [string, string] => [name, description],
      ),
    ),
    ...(spec.options ? ['', 'Options:', ...formatRows(spec.options)] : []),
    ...(aliases.length > 0 ? ['', 'Aliases:', ...formatRows(aliases)] : []),
    '',
    `Run \`${spec.path} <command> --help\` for command usage.`,
  ].join('\n')
}

function unknownCommand(spec: GroupSpec, name: string) {
  return new UsageError(
    `Unknown command "${name}". Available: ${Object.keys(spec.commands).join(', ')}`,
    `${spec.path} --help`,
  )
}

export async function dispatch(spec: GroupSpec, argv: string[]): Promise<void> {
  // `help x y` and `x y --help` reach the same place, so only one branch handles help.
  const args = argv[0] === 'help' ? [...argv.slice(1), '--help'] : argv
  const [name = '', ...rest] = args

  if (!name || HELP_FLAGS.has(name)) {
    emit(groupHelp(spec))
    return
  }

  const alias = spec.aliases?.[name]
  if (alias) return dispatch(spec, alias.split(' ').concat(rest))

  const entry = spec.commands[name]
  if (!entry) throw unknownCommand(spec, name)

  const mod = await entry.load()
  const first = rest[0]
  if (first !== undefined && HELP_FLAGS.has(first)) {
    emit(mod.help)
    return
  }

  return mod.run(rest).catch((error: unknown) => {
    throw error instanceof UsageError && error.hint === undefined
      ? new UsageError(error.message, `${spec.path} ${name} --help`)
      : error
  })
}

export function createGroup(spec: GroupSpec): CliGroup {
  return { spec, help: groupHelp(spec), run: (argv) => dispatch(spec, argv) }
}
