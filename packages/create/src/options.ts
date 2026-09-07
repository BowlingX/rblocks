import path from 'node:path'

import type { Admin, CliInput, PackageManager } from './args.ts'
import type { Feature } from './features.ts'
import type { Versions } from './versions.ts'

import { requireAdmin } from './args.ts'
import { resolveFeatures } from './features.ts'
import { detectPackageManager } from './package-manager.ts'
import { appNameFrom } from './scaffold.ts'
import { backendImageFor, readVersions } from './versions.ts'

export interface ResolvedOptions {
  dir: string
  appName: string
  admin?: Admin
  oauthClientId: string
  features: Feature[]
  versions: Versions
  backendImage: string
  packageManager: PackageManager
  skipInstall: boolean
  skipDocker: boolean
}

interface OptionDefaults {
  versions?: Versions
  packageManager?: PackageManager
}

function adminOf(input: CliInput) {
  return input.skipDocker ? undefined : requireAdmin(input)
}

export function resolveOptions(
  input: CliInput,
  available: Feature[],
  defaults: OptionDefaults = {},
): ResolvedOptions {
  const dir = path.resolve(input.dir ?? '')
  const appName = appNameFrom(dir)
  const versions = defaults.versions ?? readVersions()
  return {
    dir,
    appName,
    admin: adminOf(input),
    oauthClientId: input.oauthClientId ?? `${appName}-web`,
    features: resolveFeatures(input.with, available),
    versions,
    backendImage: input.backendImage ?? backendImageFor(versions),
    packageManager:
      input.packageManager ?? defaults.packageManager ?? detectPackageManager(),
    skipInstall: input.skipInstall,
    skipDocker: input.skipDocker,
  }
}
