import { UsageError } from '@rblocks/cli-kit'
import { describe, expect, test } from 'vitest'

import { resolveScopes } from '#cli/create-oauth-client.js'
import { requiredIdentity, resolveRole } from '#cli/create-user.js'
import { parseMigrateArgs } from '#cli/migrate.js'
import { OAUTH_SCOPES, PUBLISH_READ_SCOPE } from '#lib/oauth-scopes.js'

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
    expect(resolveScopes()).toEqual(OAUTH_SCOPES)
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
})
