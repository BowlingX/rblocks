import { UsageError } from '@rblocks/cli-kit'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'

import type { Admin, PackageManager } from './args.ts'
import type { Feature } from './features.ts'
import type { Tokens } from './files.ts'
import type { StackPorts } from './stack.ts'
import type { Versions } from './versions.ts'

import { ACTIONS_LOCK, withActionsLocks } from './actions-lock.ts'
import { renderEnv, upsertEnv } from './env-file.ts'
import { copyFeatureFiles } from './features.ts'
import { listFiles, replaceInFiles, withLines, withSections } from './files.ts'
import { mergeManifest, mergePnpmWorkspace } from './manifest-merge.ts'
import {
  frozenInstall,
  LOCKFILES,
  packageManagerPin,
  runPrefix,
  supportsReleaseAge,
} from './package-manager.ts'
import { generateSecret } from './secrets.ts'

export const templatesDir = path.join(import.meta.dirname, '..', 'templates')

export const readTemplate = (file: string) =>
  readFileSync(path.join(templatesDir, 'next', file), 'utf8')

const RENAMES: Record<string, string> = {
  _gitignore: '.gitignore',
  'env.example': '.env.example',
}

const PNPM_WORKSPACE = `minimumReleaseAgeExclude:
  - "@rblocks/*"
permissions:
  "@rblocks/core":
    skills: true
skills:
  dirs:
    - ".agents/skills"
    - ".claude/skills"
`

export interface ScaffoldOptions {
  dir: string
  appName: string
  admin?: Admin
  adminEmail?: string | undefined
  oauthClientId: string
  versions: Versions
  secrets: Record<string, string>
  backendImage: string
  ports: StackPorts
  features: Feature[]
  inputs: Record<string, string>
  packageManager: PackageManager
  packageManagerVersion?: string | undefined
}

export function appNameFrom(dir: string) {
  const name = path
    .basename(path.resolve(dir))
    .toLowerCase()
    .replaceAll(/[^a-z0-9-]+/gu, '-')
    .replaceAll(/^-+|-+$/gu, '')
  return name || 'rblocks-app'
}

export const defaultClientId = (appName: string) => `${appName}-web`

function renameTemplateFiles(dir: string) {
  for (const file of listFiles(dir)) {
    const target = RENAMES[path.basename(file)]
    if (target) renameSync(file, path.join(path.dirname(file), target))
  }
}

function insidePnpmWorkspace(dir: string): boolean {
  const parent = path.dirname(dir)
  return (
    parent !== dir &&
    (existsSync(path.join(parent, 'pnpm-workspace.yaml')) ||
      insidePnpmWorkspace(parent))
  )
}

export function ownsPnpmWorkspace(
  dir: string,
  {
    packageManager,
    packageManagerVersion,
  }: Pick<ScaffoldOptions, 'packageManager' | 'packageManagerVersion'>,
) {
  return (
    packageManager === 'pnpm' &&
    supportsReleaseAge(packageManagerVersion) &&
    !insidePnpmWorkspace(path.resolve(dir))
  )
}

export const gitignoreOf = (features: Feature[]) =>
  features.flatMap(({ gitignore, secrets }) => [
    ...gitignore,
    ...(secrets ? [secrets.file] : []),
  ])

export const readmesOf = (features: Feature[]) =>
  features.map(({ readme }) => readme).filter(Boolean)

export const envOf = (features: Feature[]) =>
  features.flatMap((feature) => Object.entries(feature.env))

export function renderSecrets(
  { template, values }: NonNullable<Feature['secrets']>,
  settings: Record<string, string>,
) {
  const declared = parseEnv(template)
  return renderEnv(
    template,
    Object.fromEntries([
      ...Object.entries(settings).filter(([name]) => name in declared),
      ...Object.entries(values).map(([name, kind]) => [
        name,
        generateSecret(kind),
      ]),
    ]),
  )
}

function writeFeatureSecrets(dir: string, features: Feature[]) {
  const settings = Object.fromEntries(envOf(features))
  for (const { secrets } of features) {
    if (!secrets) continue
    writeFileSync(
      path.join(dir, secrets.file),
      renderSecrets(secrets, settings),
    )
  }
}

type FeatureTokenOptions = Pick<
  ScaffoldOptions,
  | 'appName'
  | 'adminEmail'
  | 'oauthClientId'
  | 'inputs'
  | 'packageManager'
  | 'packageManagerVersion'
> & { backendImage?: string | undefined }

/** The tokens that feature files use; an unknown admin email or backend image stays in place. */
export function featureTokens(options: FeatureTokenOptions): Tokens {
  const { adminEmail, backendImage } = options
  return {
    '{{APP_NAME}}': options.appName,
    '{{OAUTH_CLIENT_ID}}': options.oauthClientId,
    ...(adminEmail && { '{{ADMIN_EMAIL}}': adminEmail }),
    ...(backendImage && { '{{BACKEND_IMAGE}}': backendImage }),
    ...Object.fromEntries(
      Object.entries(options.inputs).map(([name, value]) => [
        `{{${name}}}`,
        value,
      ]),
    ),
    '{{PM_RUN}}': runPrefix(options.packageManager),
    '{{PM_FROZEN_INSTALL}}': frozenInstall(
      options.packageManager,
      options.packageManagerVersion,
    ),
    '{{PM_LOCKFILE}}': LOCKFILES[options.packageManager],
    '{{PM}}': options.packageManager,
  }
}

function tokensOf(options: ScaffoldOptions): Tokens {
  return {
    '{{TARGET_DIR}}': options.dir
      .replaceAll("'", "''")
      .replaceAll('$', () => '$$'),
    '{{CORE_VERSION}}': options.versions.core,
    '{{RBLOCKS_NEXT_VERSION}}': options.versions.next,
    ...Object.fromEntries(
      Object.entries(options.ports).map(([service, port]) => [
        `{{${service.toUpperCase()}_PORT}}`,
        String(port),
      ]),
    ),
    '{{ADMIN_EMAIL}}': 'admin@example.com',
    ...featureTokens(options),
  }
}

function editFile(file: string, change: (source: string) => string) {
  writeFileSync(file, change(readFileSync(file, 'utf8')))
}

export function scaffold(options: ScaffoldOptions) {
  const { dir, features } = options
  if (existsSync(dir) && readdirSync(dir).length > 0) {
    throw new UsageError(`Directory ${dir} is not empty`)
  }
  mkdirSync(dir, { recursive: true })
  cpSync(path.join(templatesDir, 'next'), dir, { recursive: true })
  for (const feature of features) copyFeatureFiles(feature, dir)
  renameTemplateFiles(dir)
  editFile(
    path.join(dir, 'package.json'),
    (source) =>
      mergeManifest(source, source, features, packageManagerPin(options))
        .contents,
  )
  if (ownsPnpmWorkspace(dir, options)) {
    writeFileSync(
      path.join(dir, 'pnpm-workspace.yaml'),
      mergePnpmWorkspace(PNPM_WORKSPACE, features),
    )
  }
  const lock = withActionsLocks('', features)
  if (lock) writeFileSync(path.join(dir, ACTIONS_LOCK), lock)
  editFile(path.join(dir, '.gitignore'), (source) =>
    withLines(source, gitignoreOf(features)),
  )
  const example = path.join(dir, '.env.example')
  upsertEnv(example, Object.fromEntries(envOf(features)))
  editFile(path.join(dir, 'README.md'), (source) =>
    withSections(source, readmesOf(features)),
  )
  writeFeatureSecrets(dir, features)
  replaceInFiles(dir, tokensOf(options))
  writeFileSync(
    path.join(dir, '.env'),
    renderEnv(readFileSync(example, 'utf8'), options.secrets),
  )
}
