import { ConflictError, formatRows, UsageError } from '@rblocks/cli-kit'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'

import type { Feature } from './features.ts'
import type { Tokens } from './files.ts'
import type { Project } from './project.ts'

import { ACTIONS_LOCK, withActionsLocks } from './actions-lock.ts'
import { renderEnv } from './env-file.ts'
import {
  relativeFiles,
  renderFile,
  replaceTokens,
  withLines,
  withSections,
} from './files.ts'
import { mergeManifest, mergePnpmWorkspace } from './manifest-merge.ts'
import { packageManagerPin } from './package-manager.ts'
import { ENV_FILES } from './project.ts'
import {
  envOf,
  featureTokens,
  gitignoreOf,
  ownsPnpmWorkspace,
  readmesOf,
  readTemplate,
  renderSecrets,
} from './scaffold.ts'
import { unmetNeeds } from './site-needs.ts'

export interface AddOptions {
  project: Project
  requested: string[]
  features: Feature[]
  available: Feature[]
  inputs: Record<string, string>
  adminEmail?: string | undefined
}

interface Write {
  file: string
  contents: string | Buffer
  change: 'new' | 'changed'
}

interface Changes {
  writes: Write[]
  manual: string[]
}

export interface Plan extends Changes {
  kept: string[]
  conflicts: string[]
}

const UNKNOWN_TOKENS = {
  '{{BACKEND_IMAGE}}':
    'Neither .env nor .env.example sets RBLOCKS_BACKEND_IMAGE; pass --backend-image with the release your @rblocks/core belongs to',
  '{{ADMIN_EMAIL}}':
    'Pass --admin-email with the address of the production admin',
}

function renderedFiles(feature: Feature, tokens: Tokens) {
  const dir = path.join(feature.dir, 'files')
  if (!existsSync(dir)) return []
  return relativeFiles(dir)
    .filter((file) => file !== ACTIONS_LOCK)
    .map((file) => ({
      file,
      contents: renderFile(path.join(dir, file), tokens),
    }))
}

function planFiles(
  { project, requested, features }: AddOptions,
  tokens: Tokens,
) {
  const writes = new Map<string, Write>()
  const kept: string[] = []
  const conflicts: string[] = []
  for (const feature of features) {
    const existing = requested.includes(feature.name) ? conflicts : kept
    for (const { file, contents } of renderedFiles(feature, tokens)) {
      const target = path.join(project.dir, file)
      if (!existsSync(target)) {
        writes.set(file, { file, contents, change: 'new' })
      } else if (!readFileSync(target).equals(contents)) {
        existing.push(file)
      }
    }
  }
  return { writes: [...writes.values()], kept, conflicts }
}

function newSettings({ project, features }: AddOptions) {
  const example = path.join(project.dir, '.env.example')
  const recorded = existsSync(example)
    ? parseEnv(readFileSync(example, 'utf8'))
    : {}
  return envOf(features).filter(([name, value]) => recorded[name] !== value)
}

function settingsOf(options: AddOptions) {
  const { project, available } = options
  const owned = new Set(envOf(available).map(([name]) => name))
  const current = Object.entries(project.env).flatMap(([name, value]) =>
    owned.has(name) && value !== undefined ? [[name, value] as const] : [],
  )
  return Object.fromEntries([...current, ...newSettings(options)])
}

export const missingSecrets = (dir: string, features: Feature[]) =>
  features.flatMap(({ secrets }) =>
    secrets && !existsSync(path.join(dir, secrets.file)) ? [secrets] : [],
  )

function planSecrets(options: AddOptions, tokens: Tokens) {
  const { project, features } = options
  const settings = settingsOf(options)
  return missingSecrets(project.dir, features).map((secrets): Write => ({
    file: secrets.file,
    contents: replaceTokens(renderSecrets(secrets, settings), tokens),
    change: 'new',
  }))
}

function edited(
  dir: string,
  file: string,
  change: (source: string) => string,
): Write[] {
  const target = path.join(dir, file)
  const exists = existsSync(target)
  const source = exists ? readFileSync(target, 'utf8') : ''
  const contents = change(source)
  return contents === source
    ? []
    : [{ file, contents, change: exists ? 'changed' : 'new' }]
}

function planManifest({ project, features }: AddOptions): Changes {
  const manual: string[] = []
  const writes = edited(project.dir, 'package.json', (source) => {
    const merged = mergeManifest(
      source,
      readTemplate('package.json'),
      features,
      packageManagerPin(project),
    )
    manual.push(...merged.manual)
    return merged.contents
  })
  return { writes, manual }
}

function planTexts({ project, features }: AddOptions, tokens: Tokens) {
  const { dir } = project
  const readmes = readmesOf(features).map((each) => replaceTokens(each, tokens))
  const hasWorkspace =
    existsSync(path.join(dir, 'pnpm-workspace.yaml')) ||
    ownsPnpmWorkspace(dir, project)
  return [
    ...(hasWorkspace
      ? edited(dir, 'pnpm-workspace.yaml', (source) =>
          mergePnpmWorkspace(source, features),
        )
      : []),
    ...edited(dir, ACTIONS_LOCK, (source) =>
      withActionsLocks(source, features),
    ),
    ...edited(dir, '.gitignore', (source) =>
      withLines(source, gitignoreOf(features)),
    ),
    ...edited(dir, 'README.md', (source) => withSections(source, readmes)),
  ]
}

function planSettings(options: AddOptions): Changes {
  const { project, features, available } = options
  const { dir } = project
  const defaults = parseEnv(readTemplate('env.example'))
  const added = new Set(newSettings(options).map(([name]) => name))
  const secretFiles = available.flatMap(({ secrets }) => secrets?.file ?? [])
  const manual: string[] = []

  const withSettings = (file: string, source: string) => {
    const current = parseEnv(source)
    const differing = envOf(features).filter(
      ([name, value]) =>
        current[name] !== value &&
        (name in current || !secretFiles.includes(file)),
    )
    const { open = [], own = [] } = Object.groupBy(differing, ([name]) =>
      added.has(name) && (current[name] ?? defaults[name]) === defaults[name]
        ? 'open'
        : 'own',
    )
    manual.push(
      ...own.map(
        ([name, value]) =>
          `${file} keeps ${name}=${current[name] ?? ''}; the feature uses ${value}`,
      ),
    )
    return open.length > 0
      ? renderEnv(source, Object.fromEntries(open))
      : source
  }

  const writes = [...ENV_FILES, ...secretFiles]
    .filter((file) => existsSync(path.join(dir, file)))
    .flatMap((file) =>
      edited(dir, file, (source) => withSettings(file, source)),
    )
  return { writes, manual }
}

function assertKnownTokens(writes: Write[]) {
  for (const [token, message] of Object.entries(UNKNOWN_TOKENS)) {
    if (writes.some(({ contents }) => contents.includes(token))) {
      throw new UsageError(message)
    }
  }
}

export function planFeatures(options: AddOptions): Plan {
  const { project, features, inputs, adminEmail } = options
  const tokens = featureTokens({ ...project, inputs, adminEmail })
  const files = planFiles(options, tokens)
  const needs = unmetNeeds(project.dir, features)
  const manifest = planManifest(options)
  const settings = planSettings(options)
  const writes = [
    ...files.writes,
    ...needs.writes,
    ...planSecrets(options, tokens),
    ...manifest.writes,
    ...planTexts(options, tokens),
    ...settings.writes,
  ]
  assertKnownTokens(writes)
  return {
    ...files,
    writes,
    manual: [...needs.manual, ...manifest.manual, ...settings.manual],
  }
}

export function applyPlan(dir: string, { writes, conflicts }: Plan) {
  if (conflicts.length > 0) {
    throw new ConflictError(
      `Nothing was changed, because these files already exist with other content:\n${conflicts.map((file) => `  ${file}`).join('\n')}\nMove them away, run the command again and merge your changes back in.`,
    )
  }
  for (const { file, contents } of writes) {
    const target = path.join(dir, file)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, contents)
  }
}

export function planLines({ writes, kept, manual }: Plan) {
  return [
    ...formatRows([
      ...writes.map(({ change, file }) => [change, file]),
      ...kept.map((file) => ['kept', `${file} (differs from the template)`]),
    ]),
    ...(manual.length > 0 ? ['', 'Left for you to do:'] : []),
    ...manual.map((step) => `  ${step}`),
  ]
}
