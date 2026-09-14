import { UsageError } from '@rblocks/cli-kit'
import { describe, expect, test } from 'vitest'

import {
  parseProviderArgs,
  providerSpec,
} from '#cli/identity-provider/flags.js'

const STORED = {
  providerId: 'okta',
  displayName: 'Okta',
  issuer: 'https://idp.example.com',
  clientId: 'cms',
  hasClientSecret: true,
  discoveryEndpoint: null,
  scopes: ['openid', 'email'],
  pkce: true,
  allowedDomains: ['example.com'],
  roleMapping: null,
  enabled: true,
}

describe('parseProviderArgs', () => {
  test('reads repeatable domains and on/off switches', () => {
    const flags = parseProviderArgs([
      '--provider-id',
      'okta',
      '--allowed-domain',
      'example.com',
      '--allowed-domain',
      'example.org',
      '--pkce',
      'off',
      '--enabled',
      'off',
      '--scopes',
      'openid, email',
    ])

    expect(flags).toMatchObject({
      providerId: 'okta',
      allowedDomains: ['example.com', 'example.org'],
      pkce: false,
      enabled: false,
      scopes: ['openid', 'email'],
    })
  })

  test('requires the provider id', () => {
    expect(() => parseProviderArgs([])).toThrow(UsageError)
  })

  test('rejects a switch that is neither on nor off', () => {
    expect(() =>
      parseProviderArgs(['--provider-id', 'okta', '--pkce', 'maybe']),
    ).toThrow(UsageError)
  })

  test('rejects a role mapping that is not JSON', () => {
    expect(() =>
      parseProviderArgs(['--provider-id', 'okta', '--role-mapping', 'groups']),
    ).toThrow(UsageError)
  })
})

describe('providerSpec', () => {
  test('keeps the stored values an update does not name', () => {
    const flags = parseProviderArgs([
      '--provider-id',
      'okta',
      '--allowed-domain',
      'Example.COM',
    ])

    expect(providerSpec(flags, STORED)).toMatchObject({
      displayName: 'Okta',
      issuer: 'https://idp.example.com',
      clientId: 'cms',
      scopes: ['openid', 'email'],
      allowedDomains: ['example.com'],
    })
  })

  test('names the flags a first registration still needs', () => {
    const flags = parseProviderArgs(['--provider-id', 'okta'])

    expect(() => providerSpec(flags, null)).toThrow(/--issuer, --client-id/u)
  })

  test('refuses an issuer that is not an http URL', () => {
    const flags = parseProviderArgs([
      '--provider-id',
      'okta',
      '--issuer',
      'ldap://idp.example.com',
      '--client-id',
      'cms',
    ])

    expect(() => providerSpec(flags, null)).toThrow(UsageError)
  })

  test('discovers a new issuer afresh instead of reusing the stored endpoint', () => {
    const flags = parseProviderArgs([
      '--provider-id',
      'okta',
      '--issuer',
      'https://new.example.com',
    ])

    expect(
      providerSpec(flags, {
        ...STORED,
        discoveryEndpoint:
          'https://idp.example.com/.well-known/openid-configuration',
      }).discoveryEndpoint,
    ).toBeNull()
  })

  test('keeps an explicit discovery endpoint across an issuer change', () => {
    const flags = parseProviderArgs([
      '--provider-id',
      'okta',
      '--issuer',
      'https://new.example.com',
      '--discovery-endpoint',
      'https://new.example.com/oidc/.well-known/openid-configuration',
    ])

    expect(providerSpec(flags, STORED).discoveryEndpoint).toBe(
      'https://new.example.com/oidc/.well-known/openid-configuration',
    )
  })

  test('clears the domain list and the role mapping on an empty value', () => {
    const flags = parseProviderArgs([
      '--provider-id',
      'okta',
      '--allowed-domain',
      '',
      '--role-mapping',
      '',
    ])

    expect(
      providerSpec(flags, {
        ...STORED,
        roleMapping: { claim: 'groups', map: { admins: 'admin' } },
      }),
    ).toMatchObject({ allowedDomains: [], roleMapping: null })
  })

  test('defaults the display name to the provider id', () => {
    const flags = parseProviderArgs([
      '--provider-id',
      'okta',
      '--issuer',
      'https://idp.example.com',
      '--client-id',
      'cms',
    ])

    expect(providerSpec(flags, null).displayName).toBe('okta')
  })
})
