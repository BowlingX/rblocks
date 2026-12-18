import { describe, expect, it } from 'vitest'

import { SAMPLE_PROVIDERS } from '#app/admin/__fixtures__/admin-story-mocks.js'

import { EMPTY_PROVIDER, providerFormData } from './provider-schema.js'

describe('providerFormData', () => {
  it('starts a new provider from the defaults', () => {
    expect(providerFormData(null)).toBe(EMPTY_PROVIDER)
  })

  it('fills the form from a stored provider without its secret', () => {
    const [, okta] = SAMPLE_PROVIDERS
    expect(providerFormData(okta)).toMatchObject({
      displayName: 'Okta',
      providerId: okta!.providerId,
      clientSecret: '',
      enabled: false,
      roleMapping: {
        claim: 'groups',
        rules: [{ value: 'cms-admins', role: 'admin' }],
        default: 'user',
      },
    })
  })

  it('falls back to the defaults for missing values', () => {
    expect(
      providerFormData({
        __typename: 'IdentityProvider',
        id: 'node:bare',
        rowId: 'bare',
        providerId: null,
        displayName: null,
        issuer: null,
        enabled: null,
        allowedDomains: null,
        roleMapping: null,
        clientId: null,
        hasClientSecret: null,
        scopes: [null, 'openid'],
        pkce: null,
        callbackUrl: '',
      }),
    ).toEqual({
      ...EMPTY_PROVIDER,
      scopes: ['openid'],
      allowedDomains: [],
    })
  })
})
