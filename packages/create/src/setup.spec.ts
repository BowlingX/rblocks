import { existsSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from 'vitest'

import type { Setup } from './setup.ts'

import { startSetup, unfinishedSetup } from './setup.ts'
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

test('startSetup remembers the choices for a rerun', () => {
  const dir = path.join(parent(), 'my-site')
  expect(unfinishedSetup(dir)).toBeUndefined()
  startSetup(dir, start, () => writeFileSync(path.join(dir, 'a'), ''))
  expect(unfinishedSetup(dir)).toEqual({ ...start, done: ['files'] })
})

test('startSetup leaves nothing behind when creating the files fails', () => {
  const [created, given] = [path.join(parent(), 'my-site'), parent()]
  for (const dir of [created, given]) {
    expect(() =>
      startSetup(dir, start, () => {
        writeFileSync(path.join(dir, 'half'), '')
        throw new Error('disk full')
      }),
    ).toThrow('disk full')
  }
  expect(existsSync(created)).toBe(false)
  expect(readdirSync(given)).toEqual([])
})

test('plannedSteps leaves out what is skipped', () => {
  const none = { skipInstall: false, skipGit: false, skipDocker: false }
  expect(plannedSteps(none)).toHaveLength(9)
  expect(
    plannedSteps({ skipInstall: true, skipGit: false, skipDocker: true }),
  ).toEqual(['files', 'git'])
})
