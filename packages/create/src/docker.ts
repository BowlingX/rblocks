import type { Runner } from './run.ts'

import { runChecked } from './run.ts'
import { INFRA_SERVICES } from './stack.ts'

const projectFilter = (project: string) =>
  `label=com.docker.compose.project=${project}`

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

export function stopLeftoverStack(run: Runner, cwd: string, project: string) {
  const containers = ids(run, cwd, [
    'ps',
    '-aq',
    '--filter',
    projectFilter(project),
  ])
  if (containers.length === 0) return false
  runChecked(run, 'docker', ['compose', '-p', project, 'down'], { cwd })
  return true
}

export function leftoverVolumes(run: Runner, cwd: string, project: string) {
  return ids(run, cwd, [
    'volume',
    'ls',
    '-q',
    '--filter',
    projectFilter(project),
  ])
}
