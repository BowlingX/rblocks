import type { Runner } from './run.ts'

import { runChecked } from './run.ts'
import { INFRA_SERVICES } from './stack.ts'

const projectFilter = (project: string) =>
  `label=com.docker.compose.project=${project}`

/** The template labels every container and volume with the directory it was created for. */
const targetFilter = (dir: string) => `label=dev.rblocks.target=${dir}`

export function ensureDockerCompose(run: Runner, cwd: string) {
  const result = run('docker', ['compose', 'version'], { cwd, capture: true })
  if (result.status !== 0) {
    throw new Error(
      'Docker Compose is not available. Install Docker Desktop (or Docker Engine with the compose plugin), or rerun with --skip-docker.',
    )
  }
}

function imageExists(run: Runner, cwd: string, image: string) {
  const result = run('docker', ['image', 'inspect', image], {
    cwd,
    capture: true,
  })
  return result.status === 0
}

export function ensureBackendImage(run: Runner, cwd: string, image: string) {
  if (imageExists(run, cwd, image)) return
  const result = run('docker', ['pull', image], { cwd })
  if (result.status === 0) return
  throw new Error(
    `Could not pull ${image}. If access was denied, run "docker login ghcr.io" with a personal access token that has read:packages and rerun (or use --skip-docker).`,
  )
}

export function pullImages(run: Runner, cwd: string) {
  const result = run('docker', ['compose', 'pull', ...INFRA_SERVICES], { cwd })
  if (result.status !== 0) {
    throw new Error(
      'docker compose pull failed; check the Docker daemon and your network, or rerun with --skip-docker.',
    )
  }
}

function ids(run: Runner, cwd: string, args: string[]) {
  const result = run('docker', args, { cwd, capture: true })
  if (result.status !== 0) return []
  return result.stdout.split('\n').filter((line) => line !== '')
}

/** Every resource of the project must carry this target's label; a same-named stack of another directory is never touched. */
function ownedResources(
  run: Runner,
  cwd: string,
  list: string[],
  { project, dir }: { project: string; dir: string },
) {
  const found = ids(run, cwd, [...list, '--filter', projectFilter(project)])
  if (found.length === 0) return found
  const owned = ids(run, cwd, [
    ...list,
    '--filter',
    projectFilter(project),
    '--filter',
    targetFilter(dir),
  ])
  if (owned.length < found.length) {
    throw new Error(
      `Docker already has a Compose project named ${project} that was not created for ${dir}. Choose another app name, or remove it with "docker compose -p ${project} down -v" if it is yours.`,
    )
  }
  return found
}

export function stopLeftoverStack(
  run: Runner,
  cwd: string,
  target: { project: string; dir: string },
) {
  const containers = ownedResources(run, cwd, ['ps', '-aq'], target)
  if (containers.length === 0) return false
  runChecked(
    run,
    'docker',
    ['compose', '-p', target.project, 'down', '--remove-orphans'],
    { cwd },
  )
  return true
}

export function leftoverVolumes(
  run: Runner,
  cwd: string,
  target: { project: string; dir: string },
) {
  return ownedResources(run, cwd, ['volume', 'ls', '-q'], target)
}
