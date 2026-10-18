import { UsageError } from '@rblocks/cli-kit'
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from 'vitest'

import { listFeatures } from './features.ts'
import { appNameFrom, scaffold, templatesDir } from './scaffold.ts'
import { DEFAULT_PORTS } from './stack.ts'

const versions = { core: '0.3.0', next: '0.3.3', backend: '0.3.2' }
const secrets = { BETTER_AUTH_SECRET: 'auth-secret', POSTGRES_PASSWORD: 'pgpw' }
const backendImage = 'ghcr.io/bowlingx/rblocks-backend:0.3.2'
const ports = { ...DEFAULT_PORTS, backend: 9006 }
const allFeatures = () => listFeatures(path.join(templatesDir, 'features'))

function files(dir: string) {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
}

function scaffoldInto(features = allFeatures(), name = 'my-site') {
  const dir = path.join(mkdtempSync(path.join(tmpdir(), 'scaffold-')), name)
  scaffold({
    dir,
    appName: 'my-site',
    admin: { email: 'me@example.com', password: 'hunter22' },
    oauthClientId: 'my-site-web',
    versions,
    secrets,
    backendImage,
    ports,
    features,
    packageManager: 'npm',
  })
  return dir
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
  const leftovers = files(dir).filter((file) => read(dir, file).includes('{{'))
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
      packageManager: 'npm',
    }),
  ).toThrow(UsageError)
})
