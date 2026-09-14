import { describe, expect, it } from 'vitest'

import {
  availableReauthMethods,
  reauthMethodKey,
} from './available-reauth-methods.js'

const providers = [
  { providerId: 'google', displayName: 'Google' },
  { providerId: 'okta', displayName: 'Okta' },
]

const credential = { id: 'cred', providerId: 'credential' }
const google = { id: 'acc-google', providerId: 'google' }

function methods(
  overrides: Partial<Parameters<typeof availableReauthMethods>[0]> = {},
) {
  return availableReauthMethods({
    passwordSignInEnabled: true,
    passkeySignInEnabled: true,
    providers,
    accounts: [credential, google],
    passkeyCount: 1,
    ...overrides,
  })
}

describe('availableReauthMethods', () => {
  it('offers password, passkey and linked providers in that order', () => {
    expect(methods().map(reauthMethodKey)).toEqual([
      'password',
      'passkey',
      'provider:google',
    ])
  })

  it('drops the password when sign-in is off or there is no credential account', () => {
    expect(
      methods({ passwordSignInEnabled: false }).map(reauthMethodKey),
    ).toEqual(['passkey', 'provider:google'])
    expect(methods({ accounts: [google] }).map(reauthMethodKey)).toEqual([
      'passkey',
      'provider:google',
    ])
  })

  it('drops the passkey when sign-in is off or none are registered', () => {
    expect(
      methods({ passkeySignInEnabled: false }).map(reauthMethodKey),
    ).toEqual(['password', 'provider:google'])
    expect(methods({ passkeyCount: 0 }).map(reauthMethodKey)).toEqual([
      'password',
      'provider:google',
    ])
  })

  it('offers only providers the user has already linked', () => {
    expect(methods({ accounts: [credential] }).map(reauthMethodKey)).toEqual([
      'password',
      'passkey',
    ])
  })

  it('drops a linked account whose provider is no longer enabled', () => {
    const rows = methods({
      providers: [{ providerId: 'okta', displayName: 'Okta' }],
    })
    expect(rows.map(reauthMethodKey)).toEqual(['password', 'passkey'])
  })

  it('carries the provider display name', () => {
    expect(methods({ accounts: [google] })[1]).toEqual({
      kind: 'provider',
      providerId: 'google',
      displayName: 'Google',
    })
  })

  it('leaves a provider-only user with nothing when the provider is disabled', () => {
    expect(
      methods({
        accounts: [google],
        providers: [],
        passkeyCount: 0,
      }),
    ).toEqual([])
  })
})
