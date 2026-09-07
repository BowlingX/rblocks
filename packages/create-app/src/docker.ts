import type { Runner } from './run.ts'

import { INFRA_SERVICES } from './stack.ts'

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

export function pullImages(run: Runner, cwd: string, backendImage: string) {
  const backendLocal = imageExists(run, cwd, backendImage)
  const services = backendLocal ? INFRA_SERVICES : []
  const result = run('docker', ['compose', 'pull', ...services], { cwd })
  if (result.status === 0) return
  throw new Error(
    backendLocal
      ? 'docker compose pull failed; check the Docker daemon and your network, or rerun with --skip-docker.'
      : `Could not pull the images. If access to ${backendImage} was denied, run "docker login ghcr.io" with a personal access token that has read:packages and rerun (or use --skip-docker).`,
  )
}
