import path from 'node:path'

import type { Admin, CliInput, PackageManager } from './args.ts'
import type { Feature } from './features.ts'
import type { StackPorts } from './stack.ts'
import type { Versions } from './versions.ts'

import { requireAdmin } from './args.ts'
import { resolveFeatures, resolveInputs } from './features.ts'
import { resolvePackageManager } from './package-manager.ts'
import { appNameFrom, defaultClientId } from './project.ts'
import { namesAdmin } from './secrets.ts'
import { DEFAULT_PORTS } from './stack.ts'
import { backendImageFor, readVersions } from './versions.ts'

export interface ResolvedOptions {
  dir: string
  appName: string
  admin?: Admin
  adminEmail: string | undefined
  oauthClientId: string
  features: Feature[]
  inputs: Record<string, string>
  versions: Versions
  backendImage: string
  ports: StackPorts
  packageManager: PackageManager
  packageManagerVersion: string | undefined
  skipInstall: boolean
  skipDocker: boolean
  skipGit: boolean
}

interface OptionDefaults {
  versions?: Versions
  packageManager?: PackageManager
  env?: NodeJS.ProcessEnv
  /** Whether an earlier run created the admin account. */
  hasAccount?: boolean
}

function adminOf(input: CliInput, hasAccount?: boolean) {
  return input.skipDocker ? undefined : requireAdmin(input, hasAccount)
}

export const needsAdminEmail = (
  { skipDocker }: Pick<CliInput, 'skipDocker'>,
  features: Feature[],
) =>
  !skipDocker ||
  features.some(({ secrets }) => secrets !== undefined && namesAdmin(secrets))

export function resolveOptions(
  input: CliInput,
  available: Feature[],
  defaults: OptionDefaults = {},
): ResolvedOptions {
  const dir = path.resolve(input.dir ?? '')
  const appName = appNameFrom(dir)
  const versions = defaults.versions ?? readVersions()
  const features = resolveFeatures(input.with, available)
  const packageManager = resolvePackageManager(
    input.packageManager ?? defaults.packageManager,
  )
  return {
    dir,
    appName,
    admin: adminOf(input, defaults.hasAccount),
    adminEmail: input.adminEmail,
    oauthClientId: input.oauthClientId ?? defaultClientId(appName),
    features,
    inputs: resolveInputs(features, input.input, defaults.env),
    versions,
    backendImage: input.backendImage ?? backendImageFor(versions),
    ports: DEFAULT_PORTS,
    packageManager: packageManager.name,
    packageManagerVersion: packageManager.version,
    skipInstall: input.skipInstall,
    skipDocker: input.skipDocker,
    skipGit: input.skipGit,
  }
}
