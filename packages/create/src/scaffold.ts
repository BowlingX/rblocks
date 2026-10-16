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
import * as z from 'zod'

import type { Admin, PackageManager } from './args.ts'
import type { Feature } from './features.ts'
import type { StackPorts } from './stack.ts'
import type { Versions } from './versions.ts'

import { renderEnv } from './env-file.ts'
import { copyFeatureFiles } from './features.ts'
import { Strings } from './manifest.ts'
import { runPrefix } from './package-manager.ts'

export const templatesDir = path.join(import.meta.dirname, '..', 'templates')

const RENAMES: Record<string, string> = {
  _gitignore: '.gitignore',
  'env.example': '.env.example',
}

const Manifest = z.looseObject({
  name: z.string(),
  devDependencies: Strings.default({}),
})

export interface ScaffoldOptions {
  dir: string
  appName: string
  admin?: Admin
  oauthClientId: string
  versions: Versions
  secrets: Record<string, string>
  backendImage: string
  ports: StackPorts
  features: Feature[]
  packageManager: PackageManager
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

function sorted(record: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(record).toSorted(([a], [b]) => a.localeCompare(b)),
  )
}

function writeManifest(dir: string, options: ScaffoldOptions) {
  const file = path.join(dir, 'package.json')
  const merged = options.features.reduce<unknown>(
    (manifest, feature) => deepMerge(manifest, feature.packageJson),
    JSON.parse(readFileSync(file, 'utf8')),
  )
  const manifest = Manifest.parse(merged)
  manifest.name = options.appName
  manifest.devDependencies = sorted(manifest.devDependencies)
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
}

function appendLines(file: string, lines: string[]) {
  if (lines.length > 0) appendFileSync(file, `${lines.join('\n')}\n`)
}

function appendSections(file: string, sections: string[]) {
  for (const section of sections) {
    appendFileSync(file, `\n${section.trimEnd()}\n`)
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
  appendLines(
    path.join(dir, '.gitignore'),
    features.flatMap((feature) => feature.gitignore),
  )
  const example = path.join(dir, '.env.example')
  writeFileSync(
    example,
    renderEnv(
      readFileSync(example, 'utf8'),
      Object.fromEntries(
        features.flatMap((feature) => Object.entries(feature.env)),
      ),
    ),
  )
  appendSections(
    path.join(dir, 'README.md'),
    features.map((feature) => feature.readme).filter(Boolean),
  )
  replaceInFiles(dir, {
    '{{APP_NAME}}': options.appName,
    '{{TARGET_DIR}}': options.dir
      .replaceAll("'", "''")
      .replaceAll('$', () => '$$'),
    '{{ADMIN_EMAIL}}': options.admin?.email ?? 'admin@example.com',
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
    '{{PM_RUN}}': runPrefix(options.packageManager),
    '{{PM}}': options.packageManager,
  })
  writeFileSync(
    path.join(dir, '.env'),
    renderEnv(readFileSync(example, 'utf8'), options.secrets),
  )
}
