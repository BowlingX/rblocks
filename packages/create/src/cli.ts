import {
  isInteractive,
  messageOf,
  promptSecretTwice,
  promptText,
  promptYesNo,
  reportError,
} from '@rblocks/cli-kit'
import path from 'node:path'

import type { CliInput } from './args.ts'
import type { Feature, FeatureInput } from './features.ts'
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
import {
  givenInputs,
  hostingInput,
  inputProblem,
  inputsOf,
  listFeatures,
  missingFeatureInputs,
  resolveFeatures,
} from './features.ts'
import { initRepository } from './git.ts'
import { resolveOptions } from './options.ts'
import { pickPorts } from './ports.ts'
import { runChecked, runCommand } from './run.ts'
import { appNameFrom, scaffold, templatesDir } from './scaffold.ts'
import { generateSecrets } from './secrets.ts'
import { DEFAULT_PORTS } from './stack.ts'
import { summaryLines } from './summary.ts'
import { ownVersion } from './versions.ts'

const log = (line: string) => console.log(line)

async function promptAddons(
  addons: Feature[],
  chosen: string[] = [],
): Promise<string[]> {
  const [feature, ...rest] = addons
  if (!feature) return chosen
  const wanted = await promptYesNo(`Add ${feature.label}?`)
  return promptAddons(rest, wanted ? [...chosen, feature.name] : chosen)
}

function inputLabel(input: FeatureInput) {
  if (input.choices) return `${input.label} (${input.choices.join(', ')})`
  return input.example ? `${input.label}, e.g. ${input.example}` : input.label
}

async function promptInput(input: FeatureInput): Promise<string> {
  const value = await promptText(inputLabel(input), input.default)
  const problem = inputProblem(input, value)
  if (!problem) return value
  log(problem)
  return promptInput(input)
}

async function promptHosting(hosting: Feature[]) {
  for (const { name, label } of hosting) log(`  ${name}: ${label}`)
  const choice = await promptInput(hostingInput(hosting))
  return hosting.filter(({ name }) => name === choice).map(({ name }) => name)
}

async function promptFeatures(available: Feature[]) {
  const ofKind = (kind: Feature['kind']) =>
    available.filter((feature) => feature.kind === kind)
  const addons = await promptAddons(ofKind('addon'))
  return [...addons, ...(await promptHosting(ofKind('hosting')))]
}

async function promptInputs(
  pending: FeatureInput[],
  values: Record<string, string>,
): Promise<Record<string, string>> {
  const [input, ...rest] = pending
  if (!input) return values
  return promptInputs(rest, {
    ...values,
    [input.name]: await promptInput(input),
  })
}

function promptFeatureInputs(features: Feature[], inputs: CliInput['input']) {
  const given = givenInputs(features, inputs)
  const pending = inputsOf(features).filter((each) => !(each.name in given))
  return promptInputs(pending, given)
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
  const inputs = await promptFeatureInputs(
    resolveFeatures(chosen, available),
    input.input,
  )
  return { ...input, ...target, ...admin, with: chosen, input: inputs }
}

function complete(input: CliInput, available: Feature[]) {
  if (input.noInteraction || !isInteractive()) {
    assertComplete(
      input,
      missingFeatureInputs(resolveFeatures(input.with, available), input.input),
    )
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

async function provision(options: ResolvedOptions) {
  const { admin } = options
  if (!admin) return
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
  const git = options.skipGit
    ? undefined
    : initRepository(runCommand, options.dir, log)
  const backendVersion = await provision(options)
  log(summaryLines({ ...options, backendVersion, git }).join('\n'))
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
