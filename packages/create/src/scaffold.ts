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

import {
  applyPlan,
  featureTokens,
  ownsPnpmWorkspace,
  planFeatures,
} from './add.ts'
import { renderEnv } from './env-file.ts'
import { listFiles, replaceInFiles } from './files.ts'
import { mergeManifest } from './manifest-merge.ts'
import { packageManagerPin } from './package-manager.ts'
import { templatesDir } from './templates.ts'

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

function renameTemplateFiles(dir: string) {
  for (const file of listFiles(dir)) {
    const target = RENAMES[path.basename(file)]
    if (target) renameSync(file, path.join(path.dirname(file), target))
  }
}

const DEFAULT_ADMIN_EMAIL = 'admin@example.com'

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
  renameTemplateFiles(dir)
  editFile(
    path.join(dir, 'package.json'),
    (source) =>
      mergeManifest(source, source, [], packageManagerPin(options)).contents,
  )
  if (ownsPnpmWorkspace(dir, options)) {
    writeFileSync(path.join(dir, 'pnpm-workspace.yaml'), PNPM_WORKSPACE)
  }
  const adminEmail = options.adminEmail ?? DEFAULT_ADMIN_EMAIL
  replaceInFiles(dir, tokensOf({ ...options, adminEmail }))
  const env = renderEnv(
    readFileSync(path.join(dir, '.env.example'), 'utf8'),
    options.secrets,
  )
  writeFileSync(path.join(dir, '.env'), env)
  const plan = planFeatures({
    project: {
      ...options,
      packageManagerVersion: options.packageManagerVersion,
      env: parseEnv(env),
    },
    requested: [],
    features,
    available: features,
    inputs: options.inputs,
    adminEmail,
  })
  applyPlan(dir, plan)
}
