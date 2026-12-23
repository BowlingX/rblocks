import { UsageError } from '@rblocks/cli-kit'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { parseEnv } from 'node:util'
import { expect, test } from 'vitest'

import type { ScaffoldOptions } from './scaffold.ts'

import { relativeFiles } from './files.ts'
import { appNameFrom } from './project.ts'
import {
  available,
  backendImage,
  featuresOf,
  railwayInputs,
  readFile,
  scaffoldSite,
} from './site-fixture.ts'
import { DEFAULT_PORTS } from './stack.ts'
import { templatesDir } from './templates.ts'

const manifestOf = (name: string) =>
  available.find((each) => each.name === name)!
const leftoverToken = /\{\{[A-Z_]+\}\}/u

const scaffoldInto = (
  features = featuresOf('service-worker'),
  overrides: Partial<ScaffoldOptions> = {},
) =>
  scaffoldSite({
    ports: { ...DEFAULT_PORTS, app: 3001, backend: 9006 },
    features,
    ...overrides,
  })

test('appNameFrom derives a package name from the directory', () => {
  expect(appNameFrom('/tmp/My Site!')).toBe('my-site')
  expect(appNameFrom('/tmp/---')).toBe('rblocks-app')
})

test('scaffold renames template files, pins versions and renders the env', () => {
  const dir = scaffoldInto([])
  expect(existsSync(path.join(dir, '.gitignore'))).toBe(true)
  expect(existsSync(path.join(dir, '_gitignore'))).toBe(false)
  expect(existsSync(path.join(dir, 'pnpm-workspace.yaml'))).toBe(false)
  expect(existsSync(path.join(dir, '.env.example'))).toBe(true)
  const manifest = JSON.parse(readFile(dir, 'package.json')) as {
    name: string
    dependencies: Record<string, string>
    scripts: Record<string, string>
  }
  expect(manifest.name).toBe('my-site')
  expect(manifest.scripts['dev']).toBe('next dev --port 3001')
  expect(manifest.dependencies['@rblocks/core']).toBe('0.3.0')
  expect(manifest.dependencies['@rblocks/next']).toBe('0.3.3')
  const env = readFile(dir, '.env')
  expect(env).toContain(`RBLOCKS_BACKEND_IMAGE=${backendImage}`)
  expect(env).toContain('BETTER_AUTH_SECRET=auth-secret')
  expect(env).toContain('# BLOCKS_OAUTH_CLIENT_ID=')
  expect(env).toContain('RBLOCKS_APP_NAME=my-site')
  expect(env).toContain('RBLOCKS_BACKEND_PORT=9006')
  expect(env).toContain('BLOCKS_BASE_URL=http://localhost:9006')
  expect(env).toContain('BLOCKS_SELF_URL=http://localhost:3001')
  expect(env).toContain('OTEL_SERVICE_NAME=my-site-next')
  expect(env).toContain('OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318')
  expect(readFile(dir, 'docker-compose.yaml')).toContain(
    'OTEL_EXPORTER_OTLP_ENDPOINT: http://jaeger:4318',
  )
  expect(readFile(dir, '.env.example')).toContain(
    `RBLOCKS_BACKEND_IMAGE=${backendImage}`,
  )
  const leftovers = relativeFiles(dir).filter((file) =>
    leftoverToken.test(readFile(dir, file)),
  )
  expect(leftovers).toEqual([])
  expect(readFile(dir, 'README.md')).toMatch(/^# my-site/u)
  expect(readFile(dir, 'README.md')).toContain('npm run dev')
  expect(readFile(dir, 'README.md')).toContain('npm install')
  expect(readFile(dir, 'README.md')).toContain('--email me@example.com')
  expect(readFile(dir, 'README.md')).toContain('--client-id my-site-web')
  expect(existsSync(path.join(dir, 'src/sw.ts'))).toBe(false)
  expect(existsSync(path.join(dir, 'public/rblocks/editor'))).toBe(false)
  expect(env).toContain('BLOCKS_EDITOR_SW=off')
  expect(readFile(dir, 'docker-compose.yaml')).toContain('/rblocks/editor')
})

test('scaffold escapes the target directory for YAML and Compose interpolation', () => {
  const dir = scaffoldInto([], {
    dir: path.join(mkdtempSync(path.join(tmpdir(), 'site-')), "it's $HOME"),
  })
  const label = dir.replaceAll("'", "''").replaceAll('$', () => '$$')
  expect(readFile(dir, 'docker-compose.yaml')).toContain(
    `dev.rblocks.target: '${label}'`,
  )
})

test('scaffold applies the service worker overlay', () => {
  const dir = scaffoldInto()
  const manifest = JSON.parse(readFile(dir, 'package.json')) as {
    scripts: Record<string, string>
    devDependencies: Record<string, string>
  }
  expect(manifest.scripts['build']).toBe(
    'next build && serwist build serwist.config.mts',
  )
  expect(manifest.devDependencies).toMatchObject(
    manifestOf('service-worker').packageJson!['devDependencies']!,
  )
  expect(existsSync(path.join(dir, 'src/sw.ts'))).toBe(true)
  expect(readFile(dir, '.env')).toContain('BLOCKS_EDITOR_SW=production')
  const icon = 'public/rblocks/editor/icon-192.png'
  expect(readFileSync(path.join(dir, icon))).toEqual(
    readFileSync(
      path.join(templatesDir, 'features/service-worker/files', icon),
    ),
  )
  expect(readFile(dir, '.gitignore')).toContain('public/sw.js')
  expect(readFile(dir, '.env.example')).toContain('BLOCKS_EDITOR_SW=production')
  expect(readFile(dir, 'README.md')).toContain('## Editor service worker')
  expect(readFile(dir, 'public/rblocks/editor/manifest.webmanifest')).toContain(
    'my-site Editor',
  )
  expect(existsSync(path.join(dir, 'pnpm-workspace.yaml'))).toBe(false)
})

test('scaffold allows the feature builds and the rblocks skills for pnpm', () => {
  const dir = scaffoldInto(featuresOf('service-worker'), {
    packageManager: 'pnpm',
    packageManagerVersion: '12.15.0',
  })
  expect(readFile(dir, 'pnpm-workspace.yaml')).toBe(
    [
      'minimumReleaseAgeExclude:',
      '  - "@rblocks/*"',
      'permissions:',
      '  "@rblocks/core":',
      '    skills: true',
      'skills:',
      '  dirs:',
      '    - ".agents/skills"',
      '    - ".claude/skills"',
      'allowBuilds:',
      '  esbuild: true',
      '',
    ].join('\n'),
  )
})

test('scaffold refuses a non-empty directory', () => {
  const dir = scaffoldInto([])
  expect(() => scaffoldSite({ dir })).toThrow(UsageError)
})

test('scaffold applies the Railway overlay with its inputs and secrets', () => {
  const dir = scaffoldInto(featuresOf('railway'), {
    inputs: railwayInputs,
  })
  const railway = readFile(dir, '.railway/railway.ts')
  expect(railway).toContain("const SITE_DOMAIN = 'www.example.com'")
  expect(railway).toContain(
    "const REGION: keyof typeof BUCKET_REGIONS = 'us-east4-eqdc4a'",
  )
  expect(railway).toContain(`const BACKEND_IMAGE = '${backendImage}'`)
  expect(railway).toContain("const OAUTH_CLIENT_ID = 'my-site-web'")
  expect(railway).toContain("const MAIL_DOMAIN: string = 'mail.example.com'")
  expect(readFile(dir, 'deploy/site/Dockerfile')).toContain('npm ci &&')
  expect(readFile(dir, 'deploy/site/Dockerfile')).toContain(
    'COPY package.json package-lock.json',
  )
  expect(readFile(dir, 'README.md')).toContain('## Deploy on Railway')
  expect(readFile(dir, 'README.md')).toContain('npm run railway:apply')
  expect(readFile(dir, 'README.md')).toContain('npm run railway:domains')
  const secrets = readFile(dir, '.env.railway')
  expect(secrets).toContain('PROVISION_ADMIN_EMAIL=me@example.com')
  expect(secrets).toMatch(/^BETTER_AUTH_SECRET=[A-Za-z0-9_-]{43}$/mu)
  expect(secrets).toMatch(/^IMGPROXY_KEY=[0-9a-f]{64}$/mu)
  expect(secrets).toMatch(/^VALKEY_PASSWORD=[A-Za-z0-9]{24}$/mu)
  expect(secrets).toContain('# RESEND_API_KEY=')
  expect(readFile(dir, '.gitignore')).toMatch(/^\.env\.railway$/mu)
  const leftovers = relativeFiles(dir).filter((file) =>
    leftoverToken.test(readFile(dir, file)),
  )
  expect(leftovers).toEqual([])
})

test('scaffold applies the Docker overlay with its settings and secrets', () => {
  const dir = scaffoldInto(featuresOf('docker'))
  expect(existsSync(path.join(dir, 'Dockerfile'))).toBe(true)
  const compose = readFile(dir, 'compose.production.yaml')
  expect(compose).toContain("name: 'my-site-production'")
  expect(compose).toContain(`&backend-image '${backendImage}'`)
  const env = parseEnv(readFile(dir, '.env.docker'))
  expect(env).toMatchObject({
    COMPOSE_FILE: 'compose.production.yaml',
    DOMAIN: '',
    SITE_IMAGE: 'my-site-site:local',
    BLOCKS_EDITOR_SW: 'off',
    PROVISION_ADMIN_EMAIL: 'me@example.com',
    POSTGRES_PASSWORD: expect.stringMatching(/^[A-Za-z0-9]{24}$/u),
    IMGPROXY_KEY: expect.stringMatching(/^[0-9a-f]{64}$/u),
  })
  expect(readFile(dir, '.gitignore')).toMatch(/^\.env\.docker$/mu)
  expect(readFile(dir, 'README.md')).toContain(
    '## Run in production with Docker',
  )
  const leftovers = relativeFiles(dir).filter((file) =>
    leftoverToken.test(readFile(dir, file)),
  )
  expect(leftovers).toEqual([])
})

test.each([
  ['compose', 'compose.production.yaml'],
  ['vps', 'compose.vps.yaml'],
])('every variable of %s/%s is declared in .env.docker', (feature, file) => {
  const source = readFile(manifestOf(feature).dir, `files/${file}`)
  const required = [
    ...source.matchAll(/\$\{([A-Z][A-Z0-9_]*)(?::\?[^}]*)?\}/gu),
  ]
  const declared = parseEnv(manifestOf('compose').secrets!.template)
  const missing = required.flatMap(([, name = '']) =>
    name in declared ? [] : [name],
  )
  expect(required.length).toBeGreaterThan(0)
  expect(missing).toEqual([])
})

test('scaffold adds the GitHub workflow with the image it builds', () => {
  const dir = scaffoldInto(featuresOf('github-actions'))
  expect(existsSync(path.join(dir, 'Dockerfile'))).toBe(true)
  expect(existsSync(path.join(dir, '.github/dependabot.yml'))).toBe(true)
  expect(readFile(dir, '.github/workflows/site-image.yml')).toContain(
    'NPM_TOKEN=${{ secrets.NPM_TOKEN }}',
  )
  expect(readFile(dir, 'README.md')).toContain('## GitHub Actions')
})

test('the Railway Dockerfile differs from the general one only in how it gets the npm token and the commit', () => {
  const general = path.join(manifestOf('dockerfile').dir, 'files')
  const railway = path.join(manifestOf('railway').dir, 'files')
  const withoutToken = (source: string) =>
    source
      .split('\n')
      .filter((line) => !/NPM_TOKEN|^ARG RAILWAY_GIT_COMMIT_SHA$/u.test(line))
      .map((line) => line.replace('=$RAILWAY_GIT_COMMIT_SHA', ''))
  const site = readFile(railway, 'deploy/site/Dockerfile')
  expect(site).not.toContain('type=secret')
  expect(readFile(general, 'Dockerfile')).not.toContain('ARG NPM_TOKEN')
  expect(withoutToken(site)).toEqual(
    withoutToken(readFile(general, 'Dockerfile')),
  )
  expect(readFile(railway, '.dockerignore')).toBe(
    readFile(general, '.dockerignore'),
  )
})

test.each([
  ['github-actions', 'site-image.yml'],
  ['vps', 'deploy.yml'],
])('the actions.lock of %s covers exactly the actions of %s', (name, file) => {
  const workflows = path.join(manifestOf(name).dir, 'files/.github/workflows')
  const matchesIn = (source: string, pattern: RegExp) =>
    [...readFile(workflows, source).matchAll(pattern)].map(([, match]) => match)
  const used = matchesIn(file, /uses: (\S+)/gu)
  expect(used.length).toBeGreaterThan(0)
  expect(matchesIn('actions.lock', /^ +- '(.+)'$/gmu).toSorted()).toEqual(
    used.toSorted(),
  )
  expect(matchesIn('actions.lock', /^ {4}'(.+@.+)':$/gmu)).toEqual(
    expect.arrayContaining(used),
  )
})

test('scaffold carries feature settings into the production env file', () => {
  const dir = scaffoldInto(featuresOf('docker', 'service-worker'))
  expect(parseEnv(readFile(dir, '.env.docker'))).toMatchObject({
    BLOCKS_EDITOR_SW: 'production',
  })
})

test('scaffold pins the package manager that writes the lockfile', () => {
  const dir = scaffoldInto(featuresOf('railway'), {
    inputs: railwayInputs,
    packageManager: 'pnpm',
    packageManagerVersion: '10.33.4',
  })
  const manifest = JSON.parse(readFile(dir, 'package.json')) as {
    packageManager: string
  }
  expect(manifest.packageManager).toBe('pnpm@10.33.4')
  expect(readFile(dir, 'pnpm-workspace.yaml')).toContain('"@rblocks/*"')
  const dockerfile = readFile(dir, 'deploy/site/Dockerfile')
  expect(dockerfile).toContain('corepack enable')
  expect(dockerfile).toContain('pnpm install --frozen-lockfile')
})

test('scaffold leaves pnpm settings to older pnpm and to an enclosing workspace', () => {
  const old = scaffoldInto([], {
    packageManager: 'pnpm',
    packageManagerVersion: '10.0.0',
  })
  expect(existsSync(path.join(old, 'pnpm-workspace.yaml'))).toBe(false)
  const root = mkdtempSync(path.join(tmpdir(), 'workspace-'))
  writeFileSync(path.join(root, 'pnpm-workspace.yaml'), 'packages: [apps/*]\n')
  const dir = scaffoldInto(featuresOf('service-worker'), {
    dir: path.join(root, 'apps', 'my-site'),
    packageManager: 'pnpm',
    packageManagerVersion: '10.33.4',
  })
  expect(existsSync(path.join(dir, 'pnpm-workspace.yaml'))).toBe(false)
})

test('every Railway choice is handled by the stack', () => {
  const railway = manifestOf('railway')
  const stack = readFileSync(
    path.join(railway.dir, 'files/.railway/railway.ts'),
    'utf8',
  )
  const choices = railway.inputs.flatMap((input) => input.choices ?? [])
  expect(choices.filter((choice) => !stack.includes(`'${choice}'`))).toEqual([])
})
