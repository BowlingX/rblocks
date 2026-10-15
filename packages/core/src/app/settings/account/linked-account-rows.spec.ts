import { describe, expect, it } from 'vitest'

import { linkedAccountRows } from './linked-account-rows.js'

const providers = [
  { providerId: 'google', displayName: 'Google' },
  { providerId: 'okta', displayName: 'Okta' },
]

describe('linkedAccountRows', () => {
  it('keeps the only external account when there is no password', () => {
    const rows = linkedAccountRows(providers, [
      { id: 'acc-1', providerId: 'google' },
    ])
    expect(rows).toEqual([
      expect.objectContaining({
        providerId: 'google',
        accountId: 'acc-1',
        canDisconnect: false,
      }),
      expect.objectContaining({ providerId: 'okta', accountId: null }),
    ])
  })

  it('allows disconnecting once a password or a second provider exists', () => {
    const withPassword = linkedAccountRows(providers, [
      { id: 'cred', providerId: 'credential' },
      { id: 'acc-1', providerId: 'google' },
    ])
    expect(withPassword[0]?.canDisconnect).toBe(true)
    const passwordOff = linkedAccountRows(
      providers,
      [
        { id: 'cred', providerId: 'credential' },
        { id: 'acc-1', providerId: 'google' },
      ],
      { passwordSignIn: false },
    )
    expect(passwordOff[0]?.canDisconnect).toBe(false)
    const twoProviders = linkedAccountRows(providers, [
      { id: 'acc-1', providerId: 'google' },
      { id: 'acc-2', providerId: 'okta' },
    ])
    expect(twoProviders.every((row) => row.canDisconnect)).toBe(true)
  })

  it('counts only enabled providers and passkeys as other ways to sign in', () => {
    const accounts = [
      { id: 'acc-1', providerId: 'google' },
      { id: 'acc-2', providerId: 'retired' },
    ]
    expect(linkedAccountRows(providers, accounts)[0]?.canDisconnect).toBe(false)
    expect(
      linkedAccountRows(providers, accounts, { passkeySignIn: true })[0]
        ?.canDisconnect,
    ).toBe(true)
  })
})
