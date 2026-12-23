import { messageOf } from '@rblocks/cli-kit'

import type { Clock } from './bootstrap.ts'
import type { GitRepository } from './git.ts'
import type { ResolvedOptions } from './options.ts'
import type { Runner } from './run.ts'
import type { Setup } from './setup.ts'
import type { StackPorts } from './stack.ts'
import type { OnStep } from './steps.ts'

import { bootstrap } from './bootstrap.ts'
import {
  ensureBackendImage,
  ensureDockerCompose,
  leftoverVolumes,
  pullImages,
  stopLeftoverStack,
} from './docker.ts'
import { initRepository } from './git.ts'
import { installDependencies } from './package-manager.ts'
import { scaffold } from './scaffold.ts'
import { generateSecrets } from './secrets.ts'
import { finishSetup, onceIn, startSetup } from './setup.ts'
import { DEFAULT_PORTS } from './stack.ts'

interface CreateContext {
  run: Runner
  log: (line: string) => void
  onStep: OnStep
  pickPorts: () => Promise<StackPorts>
  /** What an earlier run left unfinished in the project directory. */
  unfinished: Setup | undefined
  clock?: Partial<Clock>
}

function clearEarlierStack(
  { appName, dir }: ResolvedOptions,
  { run, log }: CreateContext,
) {
  const cwd = process.cwd()
  const target = { project: appName, dir }
  if (stopLeftoverStack(run, cwd, target)) {
    log(`Stopped the earlier stack named ${appName}; its volumes are kept`)
  }
  const volumes = leftoverVolumes(run, cwd, target)
  if (volumes.length > 0) {
    log(
      `Reusing the Docker volumes of an earlier stack named ${appName} (${volumes.join(', ')}); their content is kept, but users with two-factor authentication must re-enrol it. For a clean slate, run "docker compose -p ${appName} down -v" first.`,
    )
  }
}

function prepareDocker(options: ResolvedOptions, context: CreateContext) {
  const { run, log, onStep, unfinished } = context
  const cwd = process.cwd()
  onStep('prepare', 'running')
  ensureDockerCompose(run, cwd)
  if (!unfinished) clearEarlierStack(options, context)
  log(`Checking access to ${options.backendImage}`)
  ensureBackendImage(run, cwd, options.backendImage, log)
  onStep('prepare', 'done')
}

async function choosePorts({ pickPorts, log }: CreateContext) {
  const ports = await pickPorts()
  for (const service of Object.keys(ports) as (keyof StackPorts)[]) {
    if (ports[service] === DEFAULT_PORTS[service]) continue
    log(
      `Port ${DEFAULT_PORTS[service]} is in use; ${service} uses ${ports[service]}`,
    )
  }
  return ports
}

async function createProject(options: ResolvedOptions, context: CreateContext) {
  const { log, onStep } = context
  const ports = await choosePorts(context)
  onStep('files', 'running')
  log(`Creating ${options.appName} in ${options.dir}`)
  const choices = {
    with: options.features.map(({ name }) => name),
    input: options.inputs,
    oauthClientId: options.oauthClientId,
    packageManager: options.packageManager,
    backendImage: options.backendImage,
    skipInstall: options.skipInstall,
    skipDocker: options.skipDocker,
    skipGit: options.skipGit,
  }
  return startSetup(options.dir, { ports, choices }, () =>
    scaffold({ ...options, ports, secrets: generateSecrets() }),
  )
}

async function finish(
  options: ResolvedOptions,
  { run, log, onStep, clock }: CreateContext,
  setup: Setup,
) {
  const once = onceIn(options.dir, setup, onStep)
  let git: GitRepository | undefined
  let backendVersion: string | undefined
  await once('files', () => {})
  if (!options.skipInstall) {
    await once('install', () => installDependencies(options, { run, log }))
  }
  if (!options.skipGit) {
    await once('git', () => {
      git = initRepository(run, options.dir, log)
    })
  }
  if (options.admin) {
    await once('images', () => {
      log('Pulling the Docker images')
      pullImages(run, options.dir, log)
    })
    backendVersion = await bootstrap({
      ...options,
      ...clock,
      admin: options.admin,
      run,
      log,
      once,
    })
  }
  finishSetup(options.dir)
  return { git, backendVersion }
}

/** Creates the site, or continues where an earlier run stopped. */
export async function createSite(
  options: ResolvedOptions,
  context: CreateContext,
) {
  if (!options.skipDocker) prepareDocker(options, context)
  const setup = context.unfinished ?? (await createProject(options, context))
  const site = { ...options, ports: setup.ports }
  try {
    return { ...site, ...(await finish(site, context, setup)) }
  } catch (error) {
    throw new Error(
      `${messageOf(error)}\nRun the same command again to continue. To start over, run "docker compose down -v" in ${options.dir} and delete the directory.`,
      { cause: error },
    )
  }
}
