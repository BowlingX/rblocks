import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, test } from 'vitest'

import type { CliInput } from './args.ts'
import type { ResolvedOptions } from './options.ts'
import type { Runner } from './run.ts'

import { createSite } from './create-site.ts'
import { resolveOptions } from './options.ts'
import { SETUP_FILE, unfinishedSetup } from './setup.ts'
import { DEFAULT_PORTS } from './stack.ts'

const client = '{"clientId":"id","clientSecret":"secret"}\n'

/** Answers every command with success, but the one that contains `failing`. */
function machine(failing?: string) {
  const calls: string[] = []
  const run: Runner = (command, args) => {
    const call = [command, ...args].join(' ')
    calls.push(call)
    const fails = failing !== undefined && call.includes(failing)
    return {
      status: fails || call.includes('rev-parse') ? 1 : 0,
      stdout: call.includes('create-oauth-client') ? client : '',
      stderr: '',
    }
  }
  return { calls, run }
}

function optionsFor(dir: string, overrides: Partial<CliInput> = {}) {
  return resolveOptions(
    {
      dir,
      adminEmail: 'me@example.com',
      adminPassword: 'hunter22',
      with: [],
      input: {},
      packageManager: 'npm',
      skipInstall: false,
      skipDocker: false,
      skipGit: false,
      noInteraction: true,
      version: false,
      help: false,
      ...overrides,
    },
    [],
  )
}

const freshDir = () =>
  path.join(mkdtempSync(path.join(tmpdir(), 'create-')), 'my-site')

function create(options: ResolvedOptions, run: Runner) {
  const steps: string[] = []
  const site = createSite(options, {
    run,
    log: () => {},
    onStep: (id, state) => void steps.push(`${id} ${state}`),
    pickPorts: () => Promise.resolve({ ...DEFAULT_PORTS, app: 3001 }),
    unfinished: unfinishedSetup(options.dir),
    clock: {
      fetchFn: () => Promise.resolve(Response.json({ version: '1.2.3' })),
      sleep: () => Promise.resolve(),
    },
  })
  return { site, steps }
}

describe('createSite', () => {
  test('runs every step and leaves no trace of the setup', async () => {
    const options = optionsFor(freshDir())
    const { site, steps } = create(options, machine().run)
    expect(await site).toMatchObject({
      backendVersion: '1.2.3',
      git: 'committed',
      ports: { app: 3001 },
    })
    expect(steps.filter((step) => step.endsWith('done'))).toEqual(
      [
        'prepare',
        'files',
        'install',
        'git',
        'images',
        'database',
        'account',
        'clients',
        'backend',
      ].map((id) => `${id} done`),
    )
    expect(existsSync(path.join(options.dir, SETUP_FILE))).toBe(false)
  })

  test('a rerun continues at the step that failed', async () => {
    const options = optionsFor(freshDir())
    const failed = create(options, machine('create-user').run)
    await expect(failed.site).rejects.toThrow('Run the same command again')
    expect(failed.steps.at(-1)).toBe('account running')
    const setup = readFileSync(path.join(options.dir, SETUP_FILE), 'utf8')
    expect(setup).not.toContain('hunter22')

    const { calls, run } = machine()
    await create(options, run).site
    const reran = calls.join('\n')
    expect(reran).toContain('create-user')
    expect(reran).not.toContain('npm install')
    expect(reran).not.toContain('provision')
    expect(existsSync(path.join(options.dir, SETUP_FILE))).toBe(false)
  })

  test('a rerun writes the files again when the first run was cut off', async () => {
    const options = optionsFor(freshDir())
    await expect(create(options, machine('install').run).site).rejects.toThrow(
      'Run the same command again',
    )
    const file = path.join(options.dir, SETUP_FILE)
    const setup = JSON.parse(readFileSync(file, 'utf8'))
    writeFileSync(file, JSON.stringify({ ...setup, done: [] }))
    writeFileSync(path.join(options.dir, 'half-written'), '')
    await create(options, machine().run).site
    expect(existsSync(path.join(options.dir, 'half-written'))).toBe(false)
    expect(existsSync(path.join(options.dir, 'package.json'))).toBe(true)
  })

  test('stops before it writes anything when the backend image is out of reach', async () => {
    const options = optionsFor(freshDir())
    const run: Runner = (_command, args) => ({
      status: ['image', 'pull'].includes(args[0] ?? '') ? 1 : 0,
      stdout: '',
      stderr: 'denied',
    })
    await expect(create(options, run).site).rejects.toThrow('docker login')
    expect(existsSync(options.dir)).toBe(false)
  })

  test('refuses a directory with other content', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'create-'))
    writeFileSync(path.join(dir, 'notes.txt'), 'mine')
    await expect(create(optionsFor(dir), machine().run).site).rejects.toThrow(
      'is not empty',
    )
    expect(readFileSync(path.join(dir, 'notes.txt'), 'utf8')).toBe('mine')
  })

  test('without Docker it only creates the project', async () => {
    const options = optionsFor(freshDir(), { skipDocker: true })
    const { calls, run } = machine()
    const { site, steps } = create(options, run)
    await site
    expect(steps.at(-1)).toBe('git done')
    expect(calls.some((call) => call.startsWith('docker'))).toBe(false)
  })
})
