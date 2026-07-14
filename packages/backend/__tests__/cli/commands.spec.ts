import { describe, expect, test } from 'vitest'

import { resolveScopes } from '#cli/create-oauth-client.js'
import { requiredIdentity, resolveRole } from '#cli/create-user.js'
import { applyKeystroke } from '#cli/lib/prompt.js'
import { missingFlagsError, parseCliArgs, UsageError } from '#cli/lib/usage.js'
import { OAUTH_SCOPES, PUBLISH_READ_SCOPE } from '#lib/oauth-scopes.js'

describe('applyKeystroke', () => {
  test('appends printable characters', () => {
    expect(applyKeystroke('ab', 'c')).toEqual({ action: 'edit', value: 'abc' })
  })

  test('removes the last character on backspace and delete', () => {
    expect(applyKeystroke('abc', '\u007F')).toEqual({
      action: 'edit',
      value: 'ab',
    })
    expect(applyKeystroke('abc', '\b')).toEqual({ action: 'edit', value: 'ab' })
    expect(applyKeystroke('', '\u007F')).toEqual({ action: 'edit', value: '' })
  })

  test('submits on carriage return, newline, and ctrl-d', () => {
    expect(applyKeystroke('x', '\r')).toEqual({ action: 'submit' })
    expect(applyKeystroke('x', '\n')).toEqual({ action: 'submit' })
    expect(applyKeystroke('x', '\u0004')).toEqual({ action: 'submit' })
  })

  test('interrupts on ctrl-c', () => {
    expect(applyKeystroke('x', '\u0003')).toEqual({ action: 'interrupt' })
  })

  test('ignores other control characters', () => {
    expect(applyKeystroke('x', '\u0001')).toEqual({
      action: 'edit',
      value: 'x',
    })
  })
})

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

describe('usage helpers', () => {
  test('parseCliArgs wraps parse failures as usage errors', () => {
    expect(() => parseCliArgs({ args: ['--bogus'], options: {} })).toThrow(
      UsageError,
    )
  })

  test('missingFlagsError names the missing flags', () => {
    expect(missingFlagsError(['--email']).message).toContain('--email')
  })
})
