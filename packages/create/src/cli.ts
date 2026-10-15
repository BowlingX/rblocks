import {
  isInteractive,
  messageOf,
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
import {
  ensureBackendImage,
  ensureDockerCompose,
  leftoverVolumes,
  pullImages,
  stopLeftoverStack,
} from './docker.ts'
import { listFeatures } from './features.ts'
import { resolveOptions } from './options.ts'
import { pickPorts } from './ports.ts'
import { runChecked, runCommand } from './run.ts'
import { appNameFrom, scaffold, templatesDir } from './scaffold.ts'
import { generateSecrets } from './secrets.ts'
import { DEFAULT_PORTS } from './stack.ts'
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

function preflight(options: ResolvedOptions) {
  const cwd = process.cwd()
  ensureDockerCompose(runCommand, cwd)
  const target = { project: options.appName, dir: options.dir }
  if (stopLeftoverStack(runCommand, cwd, target)) {
    log(
      `Stopped the earlier stack named ${options.appName}; its volumes are kept`,
    )
  }
  log(`Checking access to ${options.backendImage}`)
  ensureBackendImage(runCommand, cwd, options.backendImage)
  const volumes = leftoverVolumes(runCommand, cwd, target)
  if (volumes.length > 0) {
    log(
      `Reusing the Docker volumes of an earlier stack named ${options.appName} (${volumes.join(', ')}); their content is kept, but users with two-factor authentication must re-enrol it. For a clean slate, run "docker compose -p ${options.appName} down -v" first.`,
    )
  }
}

function install(options: ResolvedOptions) {
  log(`Installing dependencies with ${options.packageManager}`)
  runChecked(runCommand, options.packageManager, ['install'], {
    cwd: options.dir,
  })
}

async function choosePorts() {
  const ports = await pickPorts()
  for (const service of Object.keys(ports) as (keyof typeof ports)[]) {
    if (ports[service] === DEFAULT_PORTS[service]) continue
    log(
      `Port ${DEFAULT_PORTS[service]} is in use; ${service} uses ${ports[service]}`,
    )
  }
  return ports
}

async function provision(options: ResolvedOptions, admin: Admin) {
  log('Pulling the Docker images')
  pullImages(runCommand, options.dir)
  try {
    const result = await bootstrap({ ...options, admin, run: runCommand, log })
    return result.version
  } catch (error) {
    throw new Error(
      `${messageOf(error)}\nThe stack in ${options.dir} is still running; inspect it with "docker compose logs backend". To start over, run "docker compose down -v" there, delete the directory and rerun.`,
      { cause: error },
    )
  }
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
  if (!options.skipDocker) preflight(options)
  await create({ ...options, ports: await choosePorts() })
}

try {
  await main(process.argv.slice(2))
} catch (error) {
  process.exit(reportError(error, `${PROG} --help`))
}
