import { spawnSync } from 'node:child_process'

import type { PackageManager } from './args.ts'

import { PACKAGE_MANAGERS } from './args.ts'

function pnpmAvailable() {
  return spawnSync('pnpm', ['--version'], { stdio: 'ignore' }).status === 0
}

export function detectPackageManager(
  userAgent = process.env['npm_config_user_agent'],
  hasPnpm = pnpmAvailable,
): PackageManager {
  const agent = PACKAGE_MANAGERS.find((pm) => userAgent?.startsWith(`${pm}/`))
  return agent ?? (hasPnpm() ? 'pnpm' : 'npm')
}

export function runPrefix(pm: PackageManager) {
  return pm === 'npm' ? 'npm run' : pm
}

export function devCommand(pm: PackageManager) {
  return `${runPrefix(pm)} dev`
}
