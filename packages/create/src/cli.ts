import {
  isInteractive,
  messageOf,
  promptSecretTwice,
  promptText,
  reportError,
} from '@rblocks/cli-kit'
import path from 'node:path'

import type { CliInput } from './args.ts'
import type { Feature } from './features.ts'
import type { ResolvedOptions } from './options.ts'

import { addFeatures } from './add-command.ts'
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
  listFeatures,
  missingFeatureInputs,
  resolveFeatures,
} from './features.ts'
import { initRepository } from './git.ts'
import { needsAdminEmail, resolveOptions } from './options.ts'
import { installDependencies } from './package-manager.ts'
import { pickPorts } from './ports.ts'
import { appNameFrom, defaultClientId } from './project.ts'
import {
  promptAdminEmail,
  promptFeatureInputs,
  promptFeatures,
} from './prompts.ts'
import { runCommand } from './run.ts'
import { scaffold } from './scaffold.ts'
import { generateSecrets } from './secrets.ts'
import { DEFAULT_PORTS } from './stack.ts'
import { summaryLines } from './summary.ts'
import { templatesDir } from './templates.ts'
import { ownVersion } from './versions.ts'

const log = (line: string) => console.log(line)

async function promptEmail(input: CliInput, features: Feature[]) {
  const label = input.skipDocker ? 'Production admin email' : 'Admin email'
  return input.adminEmail || !needsAdminEmail(input, features)
    ? input.adminEmail
    : await promptAdminEmail(label)
}

async function promptPassword({ adminPassword, skipDocker }: CliInput) {
  return skipDocker
    ? adminPassword
    : (adminPassword ??
        (await promptSecretTwice('Admin password', passwordProblem)))
}

async function promptTarget(input: CliInput) {
  const dir = input.dir ?? (await promptText('Project directory', 'my-site'))
  const oauthClientId =
    input.oauthClientId ??
    (await promptText('OAuth client id', defaultClientId(appNameFrom(dir))))
  return { dir, oauthClientId }
}

async function promptMissing(
  input: CliInput,
  available: Feature[],
): Promise<CliInput> {
  const target = await promptTarget(input)
  const chosen =
    input.with.length > 0 ? input.with : await promptFeatures(available)
  const features = resolveFeatures(chosen, available)
  const adminEmail = await promptEmail(input, features)
  const adminPassword = await promptPassword(input)
  const inputs = await promptFeatureInputs(features, input.input)
  return {
    ...input,
    ...target,
    adminEmail,
    adminPassword,
    with: chosen,
    input: inputs,
  }
}

function complete(input: CliInput, available: Feature[]) {
  if (input.noInteraction || !isInteractive()) {
    const features = resolveFeatures(input.with, available)
    assertComplete(
      input,
      needsAdminEmail(input, features),
      missingFeatureInputs(features, input.input),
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
  if (!options.skipInstall) {
    installDependencies(options, { run: runCommand, log })
  }
  const git = options.skipGit
    ? undefined
    : initRepository(runCommand, options.dir, log)
  const backendVersion = await provision(options)
  log(summaryLines({ ...options, backendVersion, git }).join('\n'))
}

async function main(argv: string[], available: Feature[]) {
  const parsed = parseInput(argv)
  if (parsed.help) {
    console.log(help)
    return
  }
  if (parsed.version) {
    console.log(ownVersion())
    return
  }
  const input = await complete(parsed, available)
  const options = resolveOptions(input, available)
  if (!options.skipDocker) preflight(options)
  await create({ ...options, ports: await choosePorts() })
}

const argv = process.argv.slice(2)
const adds = argv[0] === 'add'

try {
  const available = listFeatures(path.join(templatesDir, 'features'))
  if (adds) {
    const context = { cwd: process.cwd(), available, run: runCommand, log }
    await addFeatures(argv.slice(1), context)
  } else {
    await main(argv, available)
  }
} catch (error) {
  process.exit(reportError(error, `${adds ? `${PROG} add` : PROG} --help`))
}
