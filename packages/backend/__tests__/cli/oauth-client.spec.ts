import { UsageError } from '@rblocks/cli-kit'
import { describe, expect, test } from 'vitest'

import {
  resolveApplicationType,
  resolveKind,
  resolveScopes,
} from '#cli/oauth-client/create.js'
import {
  MACHINE_CLIENT_SCOPES,
  PUBLISH_READ_SCOPE,
  USER_MANAGE_SCOPE,
} from '#lib/oauth-scopes.js'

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

describe('client kinds', () => {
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
