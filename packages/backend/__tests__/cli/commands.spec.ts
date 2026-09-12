import { UsageError } from '@rblocks/cli-kit'
import { describe, expect, test } from 'vitest'

import { parseAuthSettingsArgs } from '#cli/auth-settings.js'
import { parseMigrateArgs } from '#cli/migrate.js'

describe('parseMigrateArgs', () => {
  test('applies committed migrations only by default', () => {
    expect(parseMigrateArgs([])).toEqual({ current: false })
    expect(parseMigrateArgs(['--current'])).toEqual({ current: true })
  })

  test('rejects unknown flags as a usage error', () => {
    expect(() => parseMigrateArgs(['--shadow'])).toThrow(UsageError)
  })
})

describe('parseAuthSettingsArgs', () => {
  test('reads the switch and the output format', () => {
    expect(parseAuthSettingsArgs([])).toEqual({ patch: {}, json: false })
    expect(
      parseAuthSettingsArgs([
        '--password-sign-in',
        'off',
        '--second-factor',
        'on',
        '--json',
      ]),
    ).toEqual({
      patch: { passwordSignInEnabled: false, secondFactorRequired: true },
      json: true,
    })
  })

  test('rejects values other than on and off', () => {
    expect(() =>
      parseAuthSettingsArgs(['--password-sign-in', 'maybe']),
    ).toThrow(UsageError)
  })
})
