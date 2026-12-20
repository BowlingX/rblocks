import { UsageError } from '@rblocks/cli-kit'
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { parseEnv } from 'node:util'
import { expect, test } from 'vitest'

import type { ScaffoldOptions } from './scaffold.ts'

import { listFeatures, resolveFeatures } from './features.ts'
import { appNameFrom, scaffold, templatesDir } from './scaffold.ts'
import { DEFAULT_PORTS } from './stack.ts'

const versions = { core: '0.3.0', next: '0.3.3', backend: '0.3.2' }
const secrets = { BETTER_AUTH_SECRET: 'auth-secret', POSTGRES_PASSWORD: 'pgpw' }
const backendImage = 'ghcr.io/bowlingx/rblocks-backend:0.3.2'
const ports = { ...DEFAULT_PORTS, backend: 9006 }
const allFeatures = () => listFeatures(path.join(templatesDir, 'features'))
const feature = (name: string) => resolveFeatures([name], allFeatures())
const manifestOf = (name: string) =>
  allFeatures().find((each) => each.name === name)!
const railwayInputs = {
  SITE_DOMAIN: 'www.example.com',
  CMS_DOMAIN: 'cms.example.com',
  MEDIA_DOMAIN: 'media.example.com',
  RAILWAY_REGION: 'us-east4-eqdc4a',
  MAIL_PROVIDER: 'resend',
  MAIL_DOMAIN: 'mail.example.com',
}
const leftoverToken = /\{\{[A-Z_]+\}\}/u

function files(dir: string) {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
}

function scaffoldInto(
  features = feature('service-worker'),
  name = 'my-site',
  overrides: Partial<ScaffoldOptions> = {},
) {
  const options: ScaffoldOptions = {
    dir: path.join(mkdtempSync(path.join(tmpdir(), 'scaffold-')), name),
    appName: 'my-site',
    admin: { email: 'me@example.com', password: 'hunter22' },
    adminEmail: 'me@example.com',
    oauthClientId: 'my-site-web',
    versions,
    secrets,
    backendImage,
    ports,
    features,
    inputs: {},
    packageManager: 'npm',
    ...overrides,
  }
  scaffold(options)
  return options.dir
}

function read(dir: string, file: string) {
  return readFileSync(path.join(dir, file), 'utf8')
}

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
  const manifest = JSON.parse(read(dir, 'package.json')) as {
    name: string
    dependencies: Record<string, string>
  }
  expect(manifest.name).toBe('my-site')
  expect(manifest.dependencies['@rblocks/core']).toBe('0.3.0')
  expect(manifest.dependencies['@rblocks/next']).toBe('0.3.3')
  const env = read(dir, '.env')
  expect(env).toContain(`RBLOCKS_BACKEND_IMAGE=${backendImage}`)
  expect(env).toContain('BETTER_AUTH_SECRET=auth-secret')
  expect(env).toContain('# BLOCKS_OAUTH_CLIENT_ID=')
  expect(env).toContain('RBLOCKS_APP_NAME=my-site')
  expect(env).toContain('RBLOCKS_BACKEND_PORT=9006')
  expect(env).toContain('BLOCKS_BASE_URL=http://localhost:9006')
  expect(env).toContain('OTEL_SERVICE_NAME=my-site-next')
  expect(env).toContain('OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318')
  expect(read(dir, 'docker-compose.yaml')).toContain(
    'OTEL_EXPORTER_OTLP_ENDPOINT: http://jaeger:4318',
  )
  expect(read(dir, '.env.example')).toContain(
    `RBLOCKS_BACKEND_IMAGE=${backendImage}`,
  )
  const leftovers = files(dir).filter((file) =>
    leftoverToken.test(read(dir, file)),
  )
  expect(leftovers).toEqual([])
  expect(read(dir, 'README.md')).toMatch(/^# my-site/u)
  expect(read(dir, 'README.md')).toContain('npm run dev')
  expect(read(dir, 'README.md')).toContain('npm install')
  expect(read(dir, 'README.md')).toContain('--email me@example.com')
  expect(read(dir, 'README.md')).toContain('--client-id my-site-web')
  expect(existsSync(path.join(dir, 'src/sw.ts'))).toBe(false)
  expect(existsSync(path.join(dir, 'public/rblocks/editor'))).toBe(false)
  expect(env).toContain('BLOCKS_EDITOR_SW=off')
  expect(read(dir, 'docker-compose.yaml')).toContain('/rblocks/editor')
})

test('scaffold escapes the target directory for YAML and Compose interpolation', () => {
  const dir = scaffoldInto([], "it's $HOME")
  const label = dir.replaceAll("'", "''").replaceAll('$', () => '$$')
  expect(read(dir, 'docker-compose.yaml')).toContain(
    `dev.rblocks.target: '${label}'`,
  )
})

test('scaffold applies the service worker overlay', () => {
  const dir = scaffoldInto()
  const manifest = JSON.parse(read(dir, 'package.json')) as {
    scripts: Record<string, string>
    devDependencies: Record<string, string>
  }
  expect(manifest.scripts['build']).toBe(
    'next build && serwist build serwist.config.mts',
  )
  expect(manifest.devDependencies['serwist']).toBe('^9.5.12')
  expect(existsSync(path.join(dir, 'src/sw.ts'))).toBe(true)
  expect(read(dir, '.env')).toContain('BLOCKS_EDITOR_SW=production')
  const icon = 'public/rblocks/editor/icon-192.png'
  expect(readFileSync(path.join(dir, icon))).toEqual(
    readFileSync(
      path.join(templatesDir, 'features/service-worker/files', icon),
    ),
  )
  expect(read(dir, '.gitignore')).toContain('public/sw.js')
  expect(read(dir, '.env.example')).toContain('BLOCKS_EDITOR_SW=production')
  expect(read(dir, 'README.md')).toContain('## Editor service worker')
  expect(read(dir, 'public/rblocks/editor/manifest.webmanifest')).toContain(
    'my-site Editor',
  )
  expect(existsSync(path.join(dir, 'pnpm-workspace.yaml'))).toBe(false)
})

test('scaffold allows the feature builds and the rblocks skills for pnpm', () => {
  const dir = scaffoldInto(feature('service-worker'), 'my-site', {
    packageManager: 'pnpm',
    packageManagerVersion: '12.15.0',
  })
  expect(read(dir, 'pnpm-workspace.yaml')).toBe(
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
  expect(() =>
    scaffold({
      dir,
      appName: 'my-site',
      oauthClientId: 'my-site-web',
      versions,
      secrets,
      backendImage,
      ports,
      features: [],
      inputs: {},
      packageManager: 'npm',
    }),
  ).toThrow(UsageError)
})

test('scaffold applies the Railway overlay with its inputs and secrets', () => {
  const dir = scaffoldInto(feature('railway'), 'my-site', {
    inputs: railwayInputs,
  })
  const railway = read(dir, '.railway/railway.ts')
  expect(railway).toContain("const SITE_DOMAIN = 'www.example.com'")
  expect(railway).toContain(
    "const REGION: keyof typeof BUCKET_REGIONS = 'us-east4-eqdc4a'",
  )
  expect(railway).toContain(`const BACKEND_IMAGE = '${backendImage}'`)
  expect(railway).toContain("const OAUTH_CLIENT_ID = 'my-site-web'")
  expect(railway).toContain("const MAIL_DOMAIN: string = 'mail.example.com'")
  expect(read(dir, 'Dockerfile')).toContain('npm ci &&')
  expect(read(dir, 'Dockerfile')).toContain(
    'COPY package.json package-lock.json',
  )
  expect(read(dir, 'README.md')).toContain('## Deploy on Railway')
  expect(read(dir, 'README.md')).toContain('npm run railway:apply')
  expect(read(dir, 'README.md')).toContain('npm run railway:domains')
  const secrets = read(dir, '.env.railway')
  expect(secrets).toContain('PROVISION_ADMIN_EMAIL=me@example.com')
  expect(secrets).toMatch(/^BETTER_AUTH_SECRET=[A-Za-z0-9_-]{43}$/mu)
  expect(secrets).toMatch(/^IMGPROXY_KEY=[0-9a-f]{64}$/mu)
  expect(secrets).toMatch(/^VALKEY_PASSWORD=[A-Za-z0-9]{24}$/mu)
  expect(secrets).toContain('# RESEND_API_KEY=')
  expect(read(dir, '.gitignore')).toMatch(/^\.env\.railway$/mu)
  const leftovers = files(dir).filter((file) =>
    leftoverToken.test(read(dir, file)),
  )
  expect(leftovers).toEqual([])
})

test('scaffold applies the Docker overlay with its settings and secrets', () => {
  const dir = scaffoldInto(feature('docker'))
  expect(existsSync(path.join(dir, 'Dockerfile'))).toBe(true)
  expect(read(dir, 'compose.production.yaml')).toContain(
    "name: 'my-site-production'",
  )
  const env = parseEnv(read(dir, '.env.docker'))
  expect(env).toMatchObject({
    COMPOSE_FILE: 'compose.production.yaml',
    DOMAIN: '',
    SITE_IMAGE: 'my-site-site:local',
    BACKEND_IMAGE: backendImage,
    BLOCKS_EDITOR_SW: 'off',
    PROVISION_ADMIN_EMAIL: 'me@example.com',
    POSTGRES_PASSWORD: expect.stringMatching(/^[A-Za-z0-9]{24}$/u),
    IMGPROXY_KEY: expect.stringMatching(/^[0-9a-f]{64}$/u),
  })
  expect(read(dir, '.gitignore')).toMatch(/^\.env\.docker$/mu)
  expect(read(dir, 'README.md')).toContain('## Run in production with Docker')
  const leftovers = files(dir).filter((file) =>
    leftoverToken.test(read(dir, file)),
  )
  expect(leftovers).toEqual([])
})

test('every variable of the production Compose file is declared in .env.docker', () => {
  const docker = manifestOf('docker')
  const compose = readFileSync(
    path.join(docker.dir, 'files/compose.production.yaml'),
    'utf8',
  )
  const required = [
    ...compose.matchAll(/\$\{([A-Z][A-Z0-9_]*)(?::\?[^}]*)?\}/gu),
  ]
  const declared = parseEnv(docker.secrets!.template)
  const missing = required.flatMap(([, name = '']) =>
    name in declared ? [] : [name],
  )
  expect(required.length).toBeGreaterThan(0)
  expect(missing).toEqual([])
})

test('scaffold adds the GitHub workflow with the image it builds', () => {
  const dir = scaffoldInto(feature('github-actions'))
  expect(existsSync(path.join(dir, 'Dockerfile'))).toBe(true)
  expect(existsSync(path.join(dir, '.github/dependabot.yml'))).toBe(true)
  expect(read(dir, '.github/workflows/site-image.yml')).toContain(
    'NPM_TOKEN=${{ secrets.NPM_TOKEN }}',
  )
  expect(read(dir, 'README.md')).toContain('## GitHub Actions')
})

test('actions.lock covers exactly the actions of the GitHub workflow', () => {
  const workflows = path.join(
    manifestOf('github-actions').dir,
    'files/.github/workflows',
  )
  const matchesIn = (file: string, pattern: RegExp) =>
    [...read(workflows, file).matchAll(pattern)].map(([, match]) => match)
  const used = matchesIn('site-image.yml', /uses: (\S+)/gu)
  expect(used.length).toBeGreaterThan(0)
  expect(matchesIn('actions.lock', /^ +- '(.+)'$/gmu).toSorted()).toEqual(
    used.toSorted(),
  )
  expect(matchesIn('actions.lock', /^ {4}'(.+@.+)':$/gmu)).toEqual(
    expect.arrayContaining(used),
  )
})

test('scaffold carries feature settings into the production env file', () => {
  const dir = scaffoldInto(
    resolveFeatures(['docker', 'service-worker'], allFeatures()),
  )
  expect(parseEnv(read(dir, '.env.docker'))).toMatchObject({
    BLOCKS_EDITOR_SW: 'production',
  })
})

test('scaffold pins the package manager that writes the lockfile', () => {
  const dir = scaffoldInto(feature('railway'), 'my-site', {
    inputs: railwayInputs,
    packageManager: 'pnpm',
    packageManagerVersion: '10.33.4',
  })
  const manifest = JSON.parse(read(dir, 'package.json')) as {
    packageManager: string
  }
  expect(manifest.packageManager).toBe('pnpm@10.33.4')
  expect(read(dir, 'pnpm-workspace.yaml')).toContain('"@rblocks/*"')
  const dockerfile = read(dir, 'Dockerfile')
  expect(dockerfile).toContain('corepack enable')
  expect(dockerfile).toContain('pnpm install --frozen-lockfile')
})

test('scaffold leaves pnpm settings to older pnpm and to an enclosing workspace', () => {
  const old = scaffoldInto([], 'my-site', {
    packageManager: 'pnpm',
    packageManagerVersion: '10.0.0',
  })
  expect(existsSync(path.join(old, 'pnpm-workspace.yaml'))).toBe(false)
  const root = mkdtempSync(path.join(tmpdir(), 'workspace-'))
  writeFileSync(path.join(root, 'pnpm-workspace.yaml'), 'packages: [apps/*]\n')
  const dir = scaffoldInto(feature('service-worker'), 'my-site', {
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
