import { describe, expect, it } from 'vitest'

import { resolveAuthRedirect, targetFor } from './auth-redirect.js'

describe('auth redirect targets', () => {
  it('routes identity-provider failures to the login screen with the code', () => {
    const redirect = resolveAuthRedirect(
      '?auth-action=sso-error&error=NO_MATCHING_ACCOUNT&error_description=x',
    )
    expect(targetFor(redirect!)).toEqual({
      to: '/',
      state: { ssoError: 'NO_MATCHING_ACCOUNT' },
    })
  })

  it('marks invitation links so the reset screen can word itself accordingly', () => {
    const redirect = resolveAuthRedirect('?auth-action=invite&token=abc')
    expect(targetFor(redirect!)).toEqual({
      to: '/auth/reset-password?token=abc&invite=1',
    })
  })

  it('shows a spent or expired invitation as an invalid invitation link', () => {
    const redirect = resolveAuthRedirect(
      '?auth-action=invite&error=INVALID_TOKEN',
    )
    expect(targetFor(redirect!)).toEqual({
      to: '/auth/reset-password?error=INVALID_TOKEN&invite=1',
    })
  })

  it('sends a tokenless invitation to the login screen with a welcome flag', () => {
    const redirect = resolveAuthRedirect('?auth-action=invite')
    expect(targetFor(redirect!)).toEqual({
      to: '/',
      state: { invite: true },
    })
  })

  it('sends a linked account back to the app', () => {
    const redirect = resolveAuthRedirect('?auth-action=sso-linked')
    expect(targetFor(redirect!)).toEqual({ to: '/' })
  })
})
