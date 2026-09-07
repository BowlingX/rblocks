import {
  isInteractive,
  promptSecretTwice,
  promptText,
  promptYesNo,
  reportError,
} from '@rblocks/cli-kit'
import path from 'node:path'

import type { Admin, CliInput } from './args.ts'
import type { Feature } from './features.ts'
import type { ResolvedOptions } from './options.ts'

import {
  assertComplete,
  help,
  parseInput,
  passwordProblem,
  PROG,
} from './args.ts'
import { bootstrap } from './bootstrap.ts'
import { ensureDockerCompose, pullImages } from './docker.ts'
import { listFeatures } from './features.ts'
import { resolveOptions } from './options.ts'
import { takenPorts } from './ports.ts'
import { runChecked, runCommand } from './run.ts'
import { appNameFrom, scaffold, templatesDir } from './scaffold.ts'
import { generateSecrets } from './secrets.ts'
import { REQUIRED_PORTS } from './stack.ts'
import { summaryLines } from './summary.ts'
import { ownVersion } from './versions.ts'

const log = (line: string) => console.log(line)

async function promptFeatures(
  available: Feature[],
  chosen: string[] = [],
): Promise<string[]> {
  const [feature, ...rest] = available
  if (!feature) return chosen
  const wanted = await promptYesNo(`Add ${feature.label}?`)
  return promptFeatures(rest, wanted ? [...chosen, feature.name] : chosen)
}

async function promptAdmin(input: CliInput) {
  return {
    adminEmail:
      input.adminEmail ??
      (await promptText('Admin email', 'admin@example.com')),
    adminPassword:
      input.adminPassword ??
      (await promptSecretTwice('Admin password', passwordProblem)),
  }
}

async function promptTarget(input: CliInput) {
  const dir = input.dir ?? (await promptText('Project directory', 'my-site'))
  const oauthClientId =
    input.oauthClientId ??
    (await promptText('OAuth client id', `${appNameFrom(dir)}-web`))
  return { dir, oauthClientId }
}

async function promptMissing(
  input: CliInput,
  available: Feature[],
): Promise<CliInput> {
  const target = await promptTarget(input)
  const admin = input.skipDocker ? {} : await promptAdmin(input)
  const chosen =
    input.with.length > 0 ? input.with : await promptFeatures(available)
  return { ...input, ...target, ...admin, with: chosen }
}

function complete(input: CliInput, available: Feature[]) {
  if (input.noInteraction || !isInteractive()) {
    assertComplete(input)
    return Promise.resolve(input)
  }
  return promptMissing(input, available)
}

async function preflight() {
  ensureDockerCompose(runCommand, process.cwd())
  const taken = await takenPorts()
  if (taken.length > 0) {
    throw new Error(
      `Port(s) ${taken.join(', ')} on 127.0.0.1 are already in use; stop the other process (the rblocks stack needs ${REQUIRED_PORTS.join(', ')}) or rerun with --skip-docker.`,
    )
  }
}

function install(options: ResolvedOptions) {
  log(`Installing dependencies with ${options.packageManager}`)
  runChecked(runCommand, options.packageManager, ['install'], {
    cwd: options.dir,
  })
}

async function provision(options: ResolvedOptions, admin: Admin) {
  log('Pulling the Docker images')
  pullImages(runCommand, options.dir, options.backendImage)
  const result = await bootstrap({
    ...options,
    admin,
    run: runCommand,
    log,
  })
  return result.version
}

async function create(options: ResolvedOptions) {
  log(`Creating ${options.appName} in ${options.dir}`)
  scaffold({ ...options, secrets: generateSecrets() })
  if (!options.skipInstall) install(options)
  const backendVersion = options.admin
    ? await provision(options, options.admin)
    : undefined
  for (const line of summaryLines({ ...options, backendVersion })) log(line)
}

async function main(argv: string[]) {
  const parsed = parseInput(argv)
  if (parsed.help) {
    console.log(help)
    return
  }
  if (parsed.version) {
    console.log(ownVersion())
    return
  }
  const available = listFeatures(path.join(templatesDir, 'features'))
  const input = await complete(parsed, available)
  const options = resolveOptions(input, available)
  if (!options.skipDocker) await preflight()
  await create(options)
}

try {
  await main(process.argv.slice(2))
} catch (error) {
  process.exit(reportError(error, `${PROG} --help`))
}
