import { UsageError } from '@rblocks/cli-kit'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'
import * as z from 'zod'

import type { AddInput, PackageManager } from './args.ts'

import { PACKAGE_MANAGERS } from './args.ts'
import { readJson, Strings } from './manifest.ts'
import { LOCKFILES, resolvePackageManager } from './package-manager.ts'

const SiteManifest = z.looseObject({
  name: z.string().default(''),
  packageManager: z.string().default(''),
  dependencies: Strings.default({}),
})

export const ENV_FILES = ['.env.example', '.env']

export function appNameFrom(dir: string) {
  const name = path
    .basename(path.resolve(dir))
    .toLowerCase()
    .replaceAll(/[^a-z0-9-]+/gu, '-')
    .replaceAll(/^-+|-+$/gu, '')
  return name || 'rblocks-app'
}

export const defaultClientId = (appName: string) => `${appName}-web`

export interface Project {
  dir: string
  appName: string
  oauthClientId: string
  backendImage: string | undefined
  env: Record<string, string | undefined>
  packageManager: PackageManager
  packageManagerVersion: string | undefined
}

function readManifest(dir: string) {
  const file = path.join(dir, 'package.json')
  const manifest = existsSync(file) ? readJson(file, SiteManifest) : undefined
  if (!manifest || !('@rblocks/next' in manifest.dependencies)) {
    throw new UsageError(
      `No rblocks site in ${dir}: run the command in the directory whose package.json depends on @rblocks/next`,
    )
  }
  return manifest
}

function readEnv(dir: string) {
  const sources = ENV_FILES.map((name) => path.join(dir, name))
    .filter((file) => existsSync(file))
    .map((file) => readFileSync(file, 'utf8'))
  return parseEnv(sources.join('\n'))
}

function packageManagerOf(
  dir: string,
  declared: string,
  requested: PackageManager | undefined,
) {
  const [declaredName, version] = declared.split(/[@+]/u)
  const pinned = PACKAGE_MANAGERS.find((name) => name === declaredName)
  if (pinned && (requested ?? pinned) === pinned) {
    return { name: pinned, version }
  }
  const locked = PACKAGE_MANAGERS.find((name) =>
    existsSync(path.join(dir, LOCKFILES[name])),
  )
  return resolvePackageManager(requested ?? locked)
}

export function readProject(
  dir: string,
  input: Pick<AddInput, 'oauthClientId' | 'backendImage' | 'packageManager'>,
): Project {
  const manifest = readManifest(dir)
  const env = readEnv(dir)
  const appName = env['RBLOCKS_APP_NAME'] || appNameFrom(manifest.name || dir)
  const packageManager = packageManagerOf(
    dir,
    manifest.packageManager,
    input.packageManager,
  )
  return {
    dir,
    appName,
    env,
    oauthClientId:
      input.oauthClientId ??
      (env['BLOCKS_OAUTH_CLIENT_ID'] || defaultClientId(appName)),
    backendImage: input.backendImage ?? env['RBLOCKS_BACKEND_IMAGE'],
    packageManager: packageManager.name,
    packageManagerVersion: packageManager.version,
  }
}
