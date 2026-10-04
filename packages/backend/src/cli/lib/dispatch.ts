import { emit, formatRows, UsageError } from '@rblocks/cli-kit'

export interface CliModule {
  /** Takes the command path as it is typed, for example `rblocks user create`. */
  help: (path: string) => string
  run: (argv: string[], path: string) => Promise<void>
}

export interface CliEntry {
  description: string
  load: () => Promise<CliModule>
}

export interface GroupSpec {
  commands: Record<string, CliEntry>
  /** Older spellings, each mapping to the canonical command path that replaced it. */
  aliases?: Record<string, string>
  options?: readonly (readonly [string, string])[]
}

export interface CliGroup extends CliModule {
  spec: GroupSpec
}

const HELP_FLAGS = new Set(['--help', '-h'])

/** The path of the command `name` in the same group as the command at `path`. */
export function siblingCommand(path: string, name: string) {
  return `${path.slice(0, path.lastIndexOf(' '))} ${name}`
}

function groupHelp(spec: GroupSpec, path: string) {
  const aliases = Object.entries(spec.aliases ?? {})
  return [
    `Usage: ${path} <command> [options]`,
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
    `Run \`${path} <command> --help\` for command usage.`,
  ].join('\n')
}

function unknownCommand(spec: GroupSpec, path: string, name: string) {
  return new UsageError(
    `Unknown command "${name}". Available: ${Object.keys(spec.commands).join(', ')}`,
    `${path} --help`,
  )
}

export async function dispatch(
  spec: GroupSpec,
  argv: string[],
  path: string,
): Promise<void> {
  // `help x y` and `x y --help` reach the same place, so only one branch handles help.
  const args = argv[0] === 'help' ? [...argv.slice(1), '--help'] : argv
  const [name = '', ...rest] = args

  if (!name || HELP_FLAGS.has(name)) {
    emit(groupHelp(spec, path))
    return
  }

  const alias = spec.aliases?.[name]
  if (alias) return dispatch(spec, alias.split(' ').concat(rest), path)

  const entry = spec.commands[name]
  if (!entry) throw unknownCommand(spec, path, name)

  const mod = await entry.load()
  const commandPath = `${path} ${name}`
  const first = rest[0]
  if (first !== undefined && HELP_FLAGS.has(first)) {
    emit(mod.help(commandPath))
    return
  }

  return mod.run(rest, commandPath).catch((error: unknown) => {
    throw error instanceof UsageError && error.hint === undefined
      ? new UsageError(error.message, `${commandPath} --help`)
      : error
  })
}

export function createGroup(spec: GroupSpec): CliGroup {
  return {
    spec,
    help: (path) => groupHelp(spec, path),
    run: (argv, path) => dispatch(spec, argv, path),
  }
}
