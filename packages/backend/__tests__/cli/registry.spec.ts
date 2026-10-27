import { $ } from 'execa'
import { expect, test } from 'vitest'

import { rootSpec } from '#cli/registry.js'

import { aliasTargets, walkRegistry } from './walk-registry.js'

const commands = await walkRegistry(rootSpec, 'rblocks')

test('every command loads and its help names its own path', () => {
  expect(commands.map((command) => command.path)).toContain(
    'rblocks oauth-client create',
  )
  expect(
    commands
      .filter((command) => !command.help.startsWith(`Usage: ${command.path}`))
      .map((command) => command.path),
  ).toEqual([])
})

test('every alias points at a command that exists', () => {
  const paths = new Set(commands.map((command) => command.path))
  const targets = aliasTargets(rootSpec, 'rblocks')

  expect(targets.length).toBeGreaterThan(0)
  expect(targets.filter((target) => !paths.has(target))).toEqual([])
})

test('building help never reads the environment', async () => {
  const result = await $({
    cwd: new URL('../../', import.meta.url),
    env: { TRUSTED_ORIGINS: '***not-json***' },
    preferLocal: true,
    reject: false,
  })`vite-node ./__tests__/cli/help-probe.ts`

  expect(result.stderr).not.toContain('TRUSTED_ORIGINS')
  expect(result.exitCode).toBe(0)
  expect(result.stdout).toContain('rblocks user set-role')
})

test.each([
  [undefined, 'dev'],
  ['', 'dev'],
  ['0.17.0-release', '0.17.0-release'],
])(
  'reports version %s without loading application settings',
  async (version, expected) => {
    const result = await $({
      cwd: new URL('../../', import.meta.url),
      env: { RBLOCKS_VERSION: version, TRUSTED_ORIGINS: '***not-json***' },
      preferLocal: true,
    })`vite-node --mode test ./src/cli.ts --version`

    expect(result.stdout).toBe(expected)
  },
)

test('with LOG_FORMAT=json the CLI reports failures as JSON log lines', async () => {
  const result = await $({
    cwd: new URL('../../', import.meta.url),
    env: { LOG_FORMAT: 'json' },
    preferLocal: true,
    reject: false,
  })`vite-node --mode test ./src/cli-entry.ts user create`

  const lines = result.stderr
    .split('\n')
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line) as { level: string; msg: string })

  expect(result.exitCode).toBe(2)
  expect(lines).toContainEqual(
    expect.objectContaining({
      level: 'error',
      msg: 'Run `cli user create --help` for usage.',
    }),
  )
})
