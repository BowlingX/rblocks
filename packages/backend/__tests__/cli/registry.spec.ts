import { $ } from 'execa'
import { expect, test } from 'vitest'

import { PROG } from '#cli/lib/prog.js'
import { rootSpec } from '#cli/registry.js'

import { aliasTargets, walkRegistry } from './walk-registry.js'

const commands = await walkRegistry(rootSpec)

test('every command loads and its help names its own path', () => {
  expect(commands.map((command) => command.path)).toContain(
    `${PROG} oauth-client create`,
  )
  expect(
    commands
      .filter((command) => !command.help.startsWith(`Usage: ${command.path}`))
      .map((command) => command.path),
  ).toEqual([])
})

test('every alias points at a command that exists', () => {
  const paths = new Set(commands.map((command) => command.path))
  const targets = aliasTargets(rootSpec)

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
  expect(result.stdout).toContain(`${PROG} user set-role`)
})
