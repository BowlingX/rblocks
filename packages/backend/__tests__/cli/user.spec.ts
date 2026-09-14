import { UsageError } from '@rblocks/cli-kit'
import { describe, expect, test } from 'vitest'

import { requiredIdentity, resolveRole } from '#cli/user/create.js'
import { parseSetRoleArgs } from '#cli/user/set-role.js'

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
