import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, test } from 'vitest'

import type { Setup } from './setup.ts'

import { parseInput } from './args.ts'
import {
  clearFiles,
  hasAccount,
  resumeInput,
  SETUP_FILE,
  startSetup,
  unfinishedSetup,
} from './setup.ts'
import { DEFAULT_PORTS } from './stack.ts'
import { plannedSteps } from './steps.ts'

const start: Omit<Setup, 'done'> = {
  ports: DEFAULT_PORTS,
  choices: {
    with: ['vps'],
    input: {},
    oauthClientId: 'my-site-web',
    packageManager: 'pnpm',
    backendImage: 'backend:1',
    skipInstall: false,
    skipDocker: false,
    skipGit: false,
  },
}

const parent = () => mkdtempSync(path.join(tmpdir(), 'setup-'))

test('startSetup remembers the choices before anything else is written', () => {
  const dir = path.join(parent(), 'my-site')
  expect(unfinishedSetup(dir)).toBeUndefined()
  startSetup(dir, start)
  expect(unfinishedSetup(dir)).toEqual({ ...start, done: [] })
})

test('clearFiles keeps only the setup', () => {
  const dir = path.join(parent(), 'my-site')
  startSetup(dir, start)
  writeFileSync(path.join(dir, 'half'), '')
  clearFiles(dir)
  expect(readdirSync(dir)).toEqual([SETUP_FILE])
})

describe('resumeInput', () => {
  const setup: Setup = {
    ...start,
    choices: { ...start.choices, adminEmail: 'me@example.com' },
    done: ['files', 'account'],
  }

  test('keeps what the first run settled', () => {
    const input = parseInput(['my-site', '--package-manager=npm'], {})
    expect(resumeInput(input, unfinishedSetup(parent()))).toBe(input)
    expect(resumeInput(input, setup)).toMatchObject({
      packageManager: 'pnpm',
      adminEmail: 'me@example.com',
      with: ['vps'],
    })
    expect(hasAccount(setup)).toBe(true)
  })

  test('lets a rerun skip more', () => {
    const input = parseInput(['my-site', '--skip-docker'], {})
    expect(resumeInput(input, setup)).toMatchObject({
      skipDocker: true,
      skipInstall: false,
    })
  })

  test('refuses another account', () => {
    const input = parseInput(['my-site', '--admin-email=you@example.com'], {})
    expect(() => resumeInput(input, setup)).toThrow(
      'was started for me@example.com',
    )
  })
})

test('plannedSteps leaves out what is skipped', () => {
  const none = { skipInstall: false, skipGit: false, skipDocker: false }
  expect(plannedSteps(none)).toHaveLength(9)
  expect(
    plannedSteps({ skipInstall: true, skipGit: false, skipDocker: true }),
  ).toEqual(['files', 'git'])
})
