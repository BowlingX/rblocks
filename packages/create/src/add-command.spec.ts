import { existsSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from 'vitest'

import type { RunOptions } from './run.ts'

import { addFeatures } from './add-command.ts'
import { available, readFile, scaffoldSite } from './site-fixture.ts'

const EMAIL = ['--admin-email', 'me@example.com']

function site({ status = 0 } = {}) {
  const cwd = scaffoldSite()
  const lines: string[] = []
  const commands: [string, string[], RunOptions][] = []
  const add = (...argv: string[]) =>
    addFeatures([...argv, '--no-interaction'], {
      cwd,
      available,
      log: (line) => lines.push(line),
      run: (...command) => {
        commands.push(command)
        return { status, stdout: '', stderr: '' }
      },
    })
  return { cwd, add, commands, output: () => lines.join('\n') }
}

test('adds a feature, installs its dependencies and prints the next steps', async () => {
  const { cwd, add, commands, output } = site()
  await add('service-worker', 'docker', '--package-manager', 'npm', ...EMAIL)
  expect(commands).toEqual([['npm', ['install'], { cwd }]])
  expect(output()).toContain('new      compose.production.yaml')
  expect(output()).toContain('changed  package.json')
  expect(output()).toContain('Next steps for docker:')
  expect(readFile(cwd, 'package.json')).toContain('serwist build')
})

test('runs no install when package.json stays the same or it is skipped', async () => {
  const { add, commands, output } = site()
  await add('github-actions', '--package-manager', 'npm')
  commands.length = 0
  await add('docker', ...EMAIL)
  await add('service-worker', '--skip-install', '--package-manager', 'npm')
  expect(commands).toEqual([])
  expect(output()).toContain('Run "npm install" to update the lockfile.')
})

test('says so when there is nothing to add', async () => {
  const { add, output } = site()
  await add('docker', ...EMAIL)
  await add('docker')
  expect(output()).toContain('Nothing to add: the files of docker are there.')
})

test('names the features it knows and the inputs it misses', async () => {
  const { add, output } = site()
  await expect(add()).rejects.toThrow(
    'Name at least one feature: cloudflare, compose, docker,',
  )
  await expect(add('railway')).rejects.toThrow('SITE_DOMAIN')
  await expect(add('docker')).rejects.toThrow('--admin-email')
  await add('--help')
  expect(output()).toContain('github-actions  GitHub Actions')
})

test('a failed install keeps the files, prints the next steps and fails', async () => {
  const { cwd, add, output } = site({ status: 1 })
  await expect(
    add('service-worker', 'docker', '--package-manager', 'npm', ...EMAIL),
  ).rejects.toThrow('fix the cause and run "npm install"')
  expect(output()).toContain('Next steps for docker:')
  expect(existsSync(path.join(cwd, 'src/sw.ts'))).toBe(true)
})
