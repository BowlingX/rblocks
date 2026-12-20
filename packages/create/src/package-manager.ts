import { spawnSync } from 'node:child_process'

import type { PackageManager } from './args.ts'
import type { Runner } from './run.ts'

import { PACKAGE_MANAGERS } from './args.ts'
import { runChecked } from './run.ts'

const VERSION = /^\d+\.\d+\.\d+\S*$/u

function installedVersion(pm: PackageManager) {
  const { status, stdout } = spawnSync(pm, ['--version'], { encoding: 'utf8' })
  const version = status === 0 ? stdout.trim() : ''
  return VERSION.test(version) ? version : undefined
}

/** The requested package manager, else the one that ran the command, else pnpm when installed, else npm; with its version when known. */
export function resolvePackageManager(
  requested: PackageManager | undefined,
  userAgent = process.env['npm_config_user_agent'],
  probe = installedVersion,
): { name: PackageManager; version: string | undefined } {
  const [agentName, agentVersion = ''] =
    userAgent?.split(' ')[0]?.split('/') ?? []
  const agent = PACKAGE_MANAGERS.find((pm) => pm === agentName)
  const name = requested ?? agent
  if (name && name === agent) {
    return {
      name,
      version: VERSION.test(agentVersion) ? agentVersion : undefined,
    }
  }
  if (name) return { name, version: probe(name) }
  const pnpm = probe('pnpm')
  return pnpm
    ? { name: 'pnpm', version: pnpm }
    : { name: 'npm', version: probe('npm') }
}

export function runPrefix(pm: PackageManager) {
  return pm === 'npm' ? 'npm run' : pm
}

export function devCommand(pm: PackageManager) {
  return `${runPrefix(pm)} dev`
}

export const LOCKFILES: Record<PackageManager, string> = {
  pnpm: 'pnpm-lock.yaml',
  npm: 'package-lock.json',
  yarn: 'yarn.lock',
}

/** pnpm 10.16 added `minimumReleaseAge` and reads settings from a `pnpm-workspace.yaml` without `packages`. */
export function supportsReleaseAge(version?: string) {
  const [major = 0, minor = 0] = version?.split('.').map(Number) ?? []
  return major > 10 || (major === 10 && minor >= 16)
}

/** Installs exactly the lockfile, with the frozen flag of the yarn line that wrote it. */
export function frozenInstall(pm: PackageManager, version?: string) {
  if (pm === 'npm') return 'npm ci'
  if (pm === 'pnpm') return 'pnpm install --frozen-lockfile'
  return version?.startsWith('1.')
    ? 'yarn install --frozen-lockfile'
    : 'yarn install --immutable'
}

interface PackageManagerChoice {
  packageManager: PackageManager
  packageManagerVersion?: string | undefined
}

export function packageManagerPin({
  packageManager,
  packageManagerVersion,
}: PackageManagerChoice) {
  return packageManagerVersion && `${packageManager}@${packageManagerVersion}`
}

export function installDependencies(
  { dir, packageManager }: { dir: string; packageManager: PackageManager },
  { run, log }: { run: Runner; log: (line: string) => void },
) {
  log(`Installing dependencies with ${packageManager}`)
  runChecked(run, packageManager, ['install'], { cwd: dir })
}
