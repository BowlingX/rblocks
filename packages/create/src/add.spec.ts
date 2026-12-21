import { ConflictError, UsageError } from '@rblocks/cli-kit'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'
import { describe, expect, test } from 'vitest'

import { applyPlan, planFeatures, planLines } from './add.ts'
import { upsertEnv } from './env-file.ts'
import { relativeFiles } from './files.ts'
import { readProject } from './project.ts'
import {
  available,
  featuresOf,
  railwayInputs,
  readFile,
  scaffoldSite,
} from './site-fixture.ts'

const siteWith = (...names: string[]) =>
  scaffoldSite({
    features: featuresOf(...names),
    inputs: railwayInputs,
    packageManager: 'pnpm',
    packageManagerVersion: '12.11.2',
  })

function plan(dir: string, ...requested: string[]) {
  return planFeatures({
    project: readProject(dir, {}),
    requested,
    features: featuresOf(...requested),
    available,
    inputs: railwayInputs,
    adminEmail: 'me@example.com',
  })
}

function add(dir: string, ...requested: string[]) {
  const planned = plan(dir, ...requested)
  applyPlan(dir, planned)
  return planned
}

const secretFiles = new Set(
  available.flatMap(({ secrets }) => (secrets ? [secrets.file] : [])),
)

function contentOf(dir: string) {
  const files = relativeFiles(dir).toSorted()
  return Object.fromEntries(
    files.map((file) => [
      file,
      secretFiles.has(file)
        ? Object.keys(parseEnv(readFile(dir, file)))
        : readFile(dir, file).replaceAll(path.dirname(dir), ''),
    ]),
  )
}

describe('adding a feature gives what scaffolding with it gives', () => {
  test.each(available.map(({ name }) => name))('%s', (name) => {
    const dir = siteWith()
    add(dir, name)
    expect(contentOf(dir)).toEqual(contentOf(siteWith(name)))
  })

  test('and a second run changes nothing', () => {
    const dir = siteWith()
    add(dir, 'docker', 'github-actions', 'service-worker')
    const before = contentOf(dir)
    expect(add(dir, 'docker', 'github-actions', 'service-worker')).toEqual({
      writes: [],
      kept: [],
      conflicts: [],
      manual: [],
    })
    expect(contentOf(dir)).toEqual(before)
  })
})

test('a changed file of the feature stops it before anything is written', () => {
  const dir = siteWith()
  writeFileSync(path.join(dir, 'compose.vps.yaml'), 'services: {}\n')
  const before = contentOf(dir)
  expect(() => add(dir, 'vps')).toThrow(ConflictError)
  expect(() => add(dir, 'vps')).toThrow('  compose.vps.yaml')
  expect(contentOf(dir)).toEqual(before)
})

test('a changed file of a required layer is kept and reported', () => {
  const dir = siteWith('dockerfile')
  appendFileSync(path.join(dir, 'Dockerfile'), 'LABEL mine=1\n')
  const planned = add(dir, 'github-actions')
  expect(planned.kept).toEqual(['Dockerfile'])
  expect(planLines(planned).join('\n')).toContain('kept     Dockerfile')
  expect(readFile(dir, 'Dockerfile')).toContain('LABEL mine=1')
  expect(existsSync(path.join(dir, '.github/workflows/actions.lock'))).toBe(
    true,
  )
})

test('existing production secrets stay as they are', () => {
  const dir = siteWith('docker')
  const before = readFile(dir, '.env.docker')
  rmSync(path.join(dir, 'compose.production.yaml'))
  expect(add(dir, 'docker').writes.map(({ file }) => file)).toEqual([
    'compose.production.yaml',
  ])
  expect(readFile(dir, '.env.docker')).toBe(before)
})

test('feature settings reach the production env file in either order', () => {
  const dockerFirst = siteWith('docker')
  const secrets = parseEnv(readFile(dockerFirst, '.env.docker'))
  add(dockerFirst, 'service-worker')
  expect(parseEnv(readFile(dockerFirst, '.env.docker'))).toEqual({
    ...secrets,
    BLOCKS_EDITOR_SW: 'production',
  })

  const workerFirst = siteWith('service-worker')
  add(workerFirst, 'docker')
  expect(parseEnv(readFile(workerFirst, '.env.docker'))).toMatchObject({
    BLOCKS_EDITOR_SW: 'production',
  })
})

test('a site without a known backend image asks for it', () => {
  const dir = siteWith()
  for (const file of ['.env', '.env.example']) {
    const env = readFile(dir, file).replace(/^RBLOCKS_BACKEND_IMAGE=.*\n/mu, '')
    writeFileSync(path.join(dir, file), env)
  }
  expect(() => plan(dir, 'docker')).toThrow(UsageError)
  expect(() => plan(dir, 'docker')).toThrow('--backend-image')
  expect(() => plan(dir, 'github-actions')).not.toThrow()
})

describe('settings the user changed', () => {
  const setting = (dir: string, file: string) =>
    parseEnv(readFile(dir, file))['BLOCKS_EDITOR_SW']

  test('stay when the feature is there already, also in a new production env file', () => {
    const dir = siteWith('service-worker')
    upsertEnv(path.join(dir, '.env'), { BLOCKS_EDITOR_SW: 'off' })
    const planned = add(dir, 'service-worker', 'docker')
    expect(setting(dir, '.env')).toBe('off')
    expect(setting(dir, '.env.docker')).toBe('off')
    expect(planned.manual).toEqual([
      '.env keeps BLOCKS_EDITOR_SW=off; the feature uses production',
    ])
  })

  test('stay when a new feature finds another value than the default', () => {
    const dir = siteWith()
    upsertEnv(path.join(dir, '.env'), { BLOCKS_EDITOR_SW: 'custom' })
    const planned = add(dir, 'service-worker')
    expect(setting(dir, '.env')).toBe('custom')
    expect(setting(dir, '.env.example')).toBe('production')
    expect(planLines(planned)).toContain('Left for you to do:')
  })
})

describe('a site from an older template', () => {
  const manifestOf = (dir: string) =>
    JSON.parse(readFile(dir, 'package.json')) as Record<string, unknown>

  function olderSite() {
    const dir = siteWith()
    rmSync(path.join(dir, 'src/app/healthz'), { recursive: true })
    rmSync(path.join(dir, 'watermarks'), { recursive: true })
    const { packageManager: _, ...manifest } = manifestOf(dir)
    writeFileSync(path.join(dir, 'package.json'), JSON.stringify(manifest))
    writeFileSync(path.join(dir, 'pnpm-lock.yaml'), '')
    writeFileSync(path.join(dir, 'next.config.ts'), 'export default {}\n')
    return dir
  }

  test.each(['docker', 'railway'])('gets what %s relies on', (name) => {
    const dir = olderSite()
    const { manual } = add(dir, name)
    expect(readFile(dir, 'src/app/healthz/route.ts')).toContain('GET')
    expect(existsSync(path.join(dir, 'watermarks/ai-white.svg'))).toBe(true)
    expect(manifestOf(dir)['packageManager']).toMatch(/^pnpm@\d/u)
    expect(manual).toEqual([
      expect.stringContaining("output: 'standalone' in next.config.ts"),
    ])
  })

  test('is told to pass the CDN settings to a compose file without them', () => {
    const dir = siteWith('docker')
    const compose = path.join(dir, 'compose.production.yaml')
    writeFileSync(
      compose,
      readFile(dir, 'compose.production.yaml').replaceAll(
        /^\s+BLOCKS_(?:CDN|CLOUDFLARE_\w+):.*\n/gmu,
        '',
      ),
    )
    expect(add(dir, 'cloudflare').manual).toContainEqual(
      expect.stringContaining('BLOCKS_CLOUDFLARE_API_TOKEN to the site'),
    )
    expect(add(siteWith('docker'), 'cloudflare').manual).toEqual([])
  })

  test('keeps a health route of its own', () => {
    const dir = olderSite()
    const own = path.join(dir, 'src/app/(ops)/healthz')
    mkdirSync(own, { recursive: true })
    writeFileSync(path.join(own, 'route.ts'), '')
    add(dir, 'dockerfile')
    expect(existsSync(path.join(dir, 'src/app/healthz'))).toBe(false)
  })

  test('adds a health route when only another path ends in healthz', () => {
    const dir = olderSite()
    const other = path.join(dir, 'src/app/api/healthz')
    mkdirSync(other, { recursive: true })
    writeFileSync(path.join(other, 'route.ts'), '')
    add(dir, 'dockerfile')
    expect(existsSync(path.join(dir, 'src/app/healthz/route.ts'))).toBe(true)
  })

  test('puts the health route where the site has its pages', () => {
    const dir = olderSite()
    renameSync(path.join(dir, 'src/app'), path.join(dir, 'app'))
    add(dir, 'dockerfile')
    expect(existsSync(path.join(dir, 'app/healthz/route.ts'))).toBe(true)
  })

  test('is told to add the health route when it has no app directory', () => {
    const dir = olderSite()
    rmSync(path.join(dir, 'src/app'), { recursive: true })
    expect(add(dir, 'dockerfile').manual).toContain(
      'Answer /healthz with status 200',
    )
  })
})

test('an unknown admin email is refused instead of written as a placeholder', () => {
  const dir = siteWith()
  const options = {
    project: readProject(dir, {}),
    requested: ['docker'],
    features: featuresOf('docker'),
    available,
    inputs: {},
  }
  expect(() => planFeatures(options)).toThrow('--admin-email')
})

test('two features with the same file add it once', () => {
  const { writes } = add(siteWith(), 'docker', 'railway')
  expect(writes.filter(({ file }) => file === '.dockerignore')).toHaveLength(1)
})
