import { UsageError } from '@rblocks/cli-kit'
import {
  MACHINE_CLIENT_SCOPES,
  SCOPE_BY_PERMISSION,
} from '@rblocks/core/auth-actions'
import { describe, expect, test } from 'vitest'

import {
  parseCreateArgs,
  resolveApplicationType,
  resolveKind,
  resolveScopes,
} from '#cli/oauth-client/create.js'
import { parseUpdateArgs } from '#cli/oauth-client/update.js'

describe('resolveScopes', () => {
  test('defaults to all configured scopes', () => {
    expect(resolveScopes()).toEqual(MACHINE_CLIENT_SCOPES)
  })

  test('parses a comma-separated list with whitespace', () => {
    expect(resolveScopes(` ${SCOPE_BY_PERMISSION.publish_read} , `)).toEqual([
      SCOPE_BY_PERMISSION.publish_read,
    ])
  })

  test('rejects unknown scopes as a usage error', () => {
    expect(() => resolveScopes('bogus:scope')).toThrow(UsageError)
    expect(() => resolveScopes('bogus:scope')).toThrow('bogus:scope')
  })

  test('grants user management to app clients only', () => {
    expect(() => resolveScopes(SCOPE_BY_PERMISSION.user_manage)).toThrow(
      UsageError,
    )
    expect(resolveScopes(SCOPE_BY_PERMISSION.user_manage, 'app')).toEqual([
      SCOPE_BY_PERMISSION.user_manage,
    ])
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

const JWKS_URI = 'https://keys.example.com/jwks.json'

describe('create flags', () => {
  test('accepts an existing client or replaces it, never both', () => {
    expect(
      parseCreateArgs(['--client-id', 'importer', '--exists-ok']),
    ).toMatchObject({
      clientId: 'importer',
      existsOk: true,
      replace: false,
    })
    expect(() => parseCreateArgs(['--exists-ok', '--replace'])).toThrow(
      UsageError,
    )
  })

  test('takes the client ids the admin API takes', () => {
    expect(() => parseCreateArgs(['--client-id', 'Importer'])).toThrow(
      UsageError,
    )
  })

  test('reads public keys for machine clients only', () => {
    const app = ['--kind', 'app', '--redirect-uri', 'https://app.example/cb']
    expect(() => parseCreateArgs([...app, '--jwks-uri', JWKS_URI])).toThrow(
      '--jwks-file and --jwks-uri are for --kind machine only',
    )
    expect(() =>
      parseCreateArgs(['--jwks-file', '/nonexistent/keys.json']),
    ).toThrow(UsageError)
    expect(() =>
      parseCreateArgs(['--jwks-file', 'keys.json', '--jwks-uri', JWKS_URI]),
    ).toThrow(UsageError)
    expect(parseCreateArgs(['--jwks-uri', JWKS_URI])).toMatchObject({
      jwks: undefined,
      jwksUri: JWKS_URI,
    })
  })

  test('takes session handoff for app clients only', () => {
    const native = [
      '--kind',
      'app',
      '--application-type',
      'native',
      '--redirect-uri',
      'com.example.app:/oauth/callback',
    ]
    expect(parseCreateArgs([...native, '--session-handoff'])).toMatchObject({
      sessionHandoff: true,
    })
    expect(parseCreateArgs(native)).toMatchObject({ sessionHandoff: false })
    expect(() => parseCreateArgs(['--session-handoff'])).toThrow(
      '--session-handoff are for --kind app only',
    )
  })

  test('takes resources for resource servers only, and no scopes', () => {
    const resource = ['--resource', 'https://app.example/api/mcp']
    const server = ['--kind', 'resource-server']
    expect(parseCreateArgs([...server, ...resource])).toMatchObject({
      kind: 'resource-server',
      resources: ['https://app.example/api/mcp'],
      scopes: [],
    })
    expect(parseCreateArgs(server)).toMatchObject({ resources: [] })
    expect(() => parseCreateArgs(resource)).toThrow(
      '--resource is for --kind resource-server only',
    )
    expect(() =>
      parseCreateArgs([...server, ...resource, '--scopes', 'content:read']),
    ).toThrow(UsageError)
  })
})

describe('parseUpdateArgs', () => {
  test('carries only the named changes', () => {
    expect(
      parseUpdateArgs([
        '--client-id',
        'importer',
        '--scopes',
        'content:read, asset:read',
        '--skip-consent',
        'off',
        '--session-handoff',
        'on',
      ]),
    ).toEqual({
      clientId: 'importer',
      update: {
        scopes: ['content:read', 'asset:read'],
        skipConsent: false,
        sessionHandoff: true,
      },
    })
  })

  test('requires a client id and at least one change', () => {
    expect(() => parseUpdateArgs(['--name', 'x'])).toThrow(UsageError)
    expect(() => parseUpdateArgs(['--client-id', 'importer'])).toThrow(
      UsageError,
    )
  })

  test('rejects an empty name and a switch that is neither on nor off', () => {
    expect(() =>
      parseUpdateArgs(['--client-id', 'importer', '--name', '']),
    ).toThrow(UsageError)
    expect(() =>
      parseUpdateArgs(['--client-id', 'importer', '--skip-consent', 'yes']),
    ).toThrow(UsageError)
  })
})
