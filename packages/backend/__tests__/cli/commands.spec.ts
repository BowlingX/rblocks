import { UsageError } from '@rblocks/cli-kit'
import { describe, expect, test } from 'vitest'

import { parseAuthSettingsArgs } from '#cli/auth-settings.js'
import {
  resolveApplicationType,
  resolveKind,
  resolveScopes,
} from '#cli/create-oauth-client.js'
import { requiredIdentity, resolveRole } from '#cli/create-user.js'
import { parseMigrateArgs } from '#cli/migrate.js'
import { parseSetRoleArgs } from '#cli/set-role.js'
import {
  MACHINE_CLIENT_SCOPES,
  PUBLISH_READ_SCOPE,
  USER_MANAGE_SCOPE,
} from '#lib/oauth-scopes.js'

describe('resolveRole', () => {
  test('defaults to the default role', () => {
    expect(resolveRole()).toBe('user')
  })

  test('accepts configured roles', () => {
    expect(resolveRole('publisher')).toBe('publisher')
    expect(resolveRole('admin')).toBe('admin')
  })

  test('rejects unknown roles with the valid names', () => {
    expect(() => resolveRole('superadmin')).toThrow(UsageError)
    expect(() => resolveRole('superadmin')).toThrow('user, publisher, admin')
  })
})

describe('requiredIdentity', () => {
  test('resolves identity with name defaulting to the email local part', () => {
    expect(
      requiredIdentity({
        email: 'jane@example.com',
        role: 'publisher',
        passwordStdin: true,
        existsOk: false,
      }),
    ).toEqual({ email: 'jane@example.com', role: 'publisher', name: 'jane' })
  })

  test('lists every missing input at once', () => {
    expect(() =>
      requiredIdentity({ passwordStdin: false, existsOk: false }),
    ).toThrow(/--email.*--password-stdin \(or --password\)/u)
  })
})

describe('parseMigrateArgs', () => {
  test('applies committed migrations only by default', () => {
    expect(parseMigrateArgs([])).toEqual({ current: false })
    expect(parseMigrateArgs(['--current'])).toEqual({ current: true })
  })

  test('rejects unknown flags as a usage error', () => {
    expect(() => parseMigrateArgs(['--shadow'])).toThrow(UsageError)
  })
})

describe('resolveScopes', () => {
  test('defaults to all configured scopes', () => {
    expect(resolveScopes()).toEqual(MACHINE_CLIENT_SCOPES)
  })

  test('parses a comma-separated list with whitespace', () => {
    expect(resolveScopes(` ${PUBLISH_READ_SCOPE} , `)).toEqual([
      PUBLISH_READ_SCOPE,
    ])
  })

  test('rejects unknown scopes as a usage error', () => {
    expect(() => resolveScopes('bogus:scope')).toThrow(UsageError)
    expect(() => resolveScopes('bogus:scope')).toThrow('bogus:scope')
  })

  test('refuses user management for machine clients', () => {
    expect(() => resolveScopes(USER_MANAGE_SCOPE)).toThrow(UsageError)
  })
})

describe('create-oauth-client kinds', () => {
  test('app clients may hold identity scopes, machine clients may not', () => {
    expect(resolveScopes('openid,email', 'app')).toEqual(['openid', 'email'])
    expect(() => resolveScopes('openid', 'machine')).toThrow(UsageError)
  })

  test('defaults differ per kind', () => {
    expect(resolveScopes(undefined, 'app')).toEqual([
      'openid',
      'profile',
      'email',
    ])
    expect(resolveScopes()).toContain('content:read')
  })

  test('rejects an unknown kind or application type', () => {
    expect(() => resolveKind('service')).toThrow(UsageError)
    expect(() => resolveApplicationType('desktop')).toThrow(UsageError)
    expect(resolveKind()).toBe('machine')
    expect(resolveApplicationType('native')).toBe('native')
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

describe('parseSetRoleArgs', () => {
  test('requires email and a known role', () => {
    expect(parseSetRoleArgs(['--email', 'a@b.c', '--role', 'admin'])).toEqual({
      email: 'a@b.c',
      role: 'admin',
    })
    expect(() => parseSetRoleArgs(['--role', 'admin'])).toThrow(/--email/u)
    expect(() =>
      parseSetRoleArgs(['--email', 'a@b.c', '--role', 'root']),
    ).toThrow(UsageError)
  })
})
