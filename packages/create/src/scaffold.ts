import { UsageError } from '@rblocks/cli-kit'
import {
  appendFileSync,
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
import * as z from 'zod'

import type { Admin, PackageManager } from './args.ts'
import type { Feature } from './features.ts'
import type { StackPorts } from './stack.ts'
import type { Versions } from './versions.ts'

import { renderEnv } from './env-file.ts'
import { copyFeatureFiles } from './features.ts'
import { Strings } from './manifest.ts'
import {
  frozenInstall,
  LOCKFILES,
  runPrefix,
  supportsReleaseAge,
} from './package-manager.ts'
import { generateSecret } from './secrets.ts'

export const templatesDir = path.join(import.meta.dirname, '..', 'templates')

const RENAMES: Record<string, string> = {
  _gitignore: '.gitignore',
  'env.example': '.env.example',
}

const PNPM_WORKSPACE = {
  minimumReleaseAgeExclude: ['@rblocks/*'],
  permissions: { '@rblocks/core': { skills: true } },
  skills: { dirs: ['.agents/skills', '.claude/skills'] },
}

const PLAIN_YAML_KEY = /^[A-Za-z][\w-]*$/u

const Manifest = z.looseObject({
  name: z.string(),
  devDependencies: Strings.default({}),
})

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
  packageManagerVersion?: string
}

export function appNameFrom(dir: string) {
  const name = path
    .basename(path.resolve(dir))
    .toLowerCase()
    .replaceAll(/[^a-z0-9-]+/gu, '-')
    .replaceAll(/^-+|-+$/gu, '')
  return name || 'rblocks-app'
}

function listFiles(dir: string) {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
}

function renameTemplateFiles(dir: string) {
  for (const file of listFiles(dir)) {
    const target = RENAMES[path.basename(file)]
    if (target) renameSync(file, path.join(path.dirname(file), target))
  }
}

function replaceInFiles(dir: string, replacements: Record<string, string>) {
  for (const file of listFiles(dir)) {
    const source = readFileSync(file, 'utf8')
    const replaced = Object.entries(replacements).reduce(
      (text, [from, to]) => text.replaceAll(from, () => to),
      source,
    )
    if (replaced !== source) writeFileSync(file, replaced)
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function deepMerge(base: unknown, extra: unknown): unknown {
  if (isRecord(base) && isRecord(extra)) {
    const merged = { ...base }
    for (const [key, value] of Object.entries(extra)) {
      merged[key] = deepMerge(merged[key], value)
    }
    return merged
  }
  if (Array.isArray(base) && Array.isArray(extra)) return [...base, ...extra]
  return extra
}

function withFeatures(
  base: unknown,
  features: Feature[],
  part: 'packageJson' | 'pnpmWorkspace',
) {
  return features.reduce(
    (merged, feature) => deepMerge(merged, feature[part]),
    base,
  )
}

function toYaml(value: unknown, indent = ''): string {
  if (Array.isArray(value)) {
    return value.map((item) => `\n${indent}- ${JSON.stringify(item)}`).join('')
  }
  if (!isRecord(value)) return ` ${JSON.stringify(value)}`
  return Object.entries(value)
    .map(([key, item]) => {
      const name = PLAIN_YAML_KEY.test(key) ? key : JSON.stringify(key)
      return `\n${indent}${name}:${toYaml(item, `${indent}  `)}`
    })
    .join('')
}

function sorted(record: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(record).toSorted(([a], [b]) => a.localeCompare(b)),
  )
}

function writeManifest(dir: string, options: ScaffoldOptions) {
  const file = path.join(dir, 'package.json')
  const manifest = Manifest.parse(
    withFeatures(
      JSON.parse(readFileSync(file, 'utf8')),
      options.features,
      'packageJson',
    ),
  )
  manifest.name = options.appName
  manifest.devDependencies = sorted(manifest.devDependencies)
  if (options.packageManagerVersion) {
    manifest['packageManager'] =
      `${options.packageManager}@${options.packageManagerVersion}`
  }
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
}

function insidePnpmWorkspace(dir: string): boolean {
  const parent = path.dirname(dir)
  return (
    parent !== dir &&
    (existsSync(path.join(parent, 'pnpm-workspace.yaml')) ||
      insidePnpmWorkspace(parent))
  )
}

function writePnpmWorkspace(dir: string, options: ScaffoldOptions) {
  if (
    options.packageManager === 'pnpm' &&
    supportsReleaseAge(options.packageManagerVersion) &&
    !insidePnpmWorkspace(path.resolve(dir))
  ) {
    const settings = withFeatures(
      PNPM_WORKSPACE,
      options.features,
      'pnpmWorkspace',
    )
    writeFileSync(
      path.join(dir, 'pnpm-workspace.yaml'),
      `${toYaml(settings).trimStart()}\n`,
    )
  }
}

function appendLines(file: string, lines: string[]) {
  if (lines.length > 0) appendFileSync(file, `${lines.join('\n')}\n`)
}

function appendSections(file: string, sections: string[]) {
  for (const section of sections) {
    appendFileSync(file, `\n${section.trimEnd()}\n`)
  }
}

const envOf = (features: Feature[]) =>
  features.flatMap((feature) => Object.entries(feature.env))

function writeFeatureSecrets(dir: string, features: Feature[]) {
  for (const { secrets } of features) {
    if (!secrets) continue
    const declared = parseEnv(secrets.template)
    const settings = envOf(features).filter(([name]) => name in declared)
    const generated = Object.entries(secrets.values).map(([name, kind]) => [
      name,
      generateSecret(kind),
    ])
    writeFileSync(
      path.join(dir, secrets.file),
      renderEnv(
        secrets.template,
        Object.fromEntries([...settings, ...generated]),
      ),
    )
  }
}

function tokensOf(options: ScaffoldOptions): Record<string, string> {
  return {
    '{{APP_NAME}}': options.appName,
    '{{TARGET_DIR}}': options.dir
      .replaceAll("'", "''")
      .replaceAll('$', () => '$$'),
    '{{ADMIN_EMAIL}}': options.adminEmail ?? 'admin@example.com',
    '{{OAUTH_CLIENT_ID}}': options.oauthClientId,
    '{{CORE_VERSION}}': options.versions.core,
    '{{RBLOCKS_NEXT_VERSION}}': options.versions.next,
    '{{BACKEND_IMAGE}}': options.backendImage,
    ...Object.fromEntries(
      Object.entries(options.ports).map(([service, port]) => [
        `{{${service.toUpperCase()}_PORT}}`,
        String(port),
      ]),
    ),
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

export function scaffold(options: ScaffoldOptions) {
  const { dir, features } = options
  if (existsSync(dir) && readdirSync(dir).length > 0) {
    throw new UsageError(`Directory ${dir} is not empty`)
  }
  mkdirSync(dir, { recursive: true })
  cpSync(path.join(templatesDir, 'next'), dir, { recursive: true })
  for (const feature of features) copyFeatureFiles(feature, dir)
  renameTemplateFiles(dir)
  writeManifest(dir, options)
  writePnpmWorkspace(dir, options)
  appendLines(
    path.join(dir, '.gitignore'),
    features.flatMap((feature) => [
      ...feature.gitignore,
      ...(feature.secrets ? [feature.secrets.file] : []),
    ]),
  )
  const example = path.join(dir, '.env.example')
  writeFileSync(
    example,
    renderEnv(
      readFileSync(example, 'utf8'),
      Object.fromEntries(envOf(features)),
    ),
  )
  appendSections(
    path.join(dir, 'README.md'),
    features.map((feature) => feature.readme).filter(Boolean),
  )
  writeFeatureSecrets(dir, features)
  replaceInFiles(dir, tokensOf(options))
  writeFileSync(
    path.join(dir, '.env'),
    renderEnv(readFileSync(example, 'utf8'), options.secrets),
  )
}
