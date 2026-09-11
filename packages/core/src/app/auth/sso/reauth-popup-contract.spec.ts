import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  REAUTH_POPUP_MESSAGE,
  isReauthPopupMessage,
  readReauthCallback,
  reauthCallbackUrl,
  reportReauthPopupResult,
} from './reauth-popup-contract.js'

const CALLBACK = '?auth-action=sso-reauthenticated&reauth-nonce=abc123'

function setLocation(search: string, pathname = '/editor') {
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: {
      origin: 'https://app.example',
      pathname,
      search,
      href: `https://app.example${pathname}${search}`,
    },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('readReauthCallback', () => {
  it('reads the nonce and a missing error', () => {
    expect(readReauthCallback(CALLBACK)).toEqual({
      nonce: 'abc123',
      error: null,
    })
  })

  it('carries an error the provider came back with', () => {
    expect(readReauthCallback(`${CALLBACK}&error=PROVIDER_DISABLED`)).toEqual({
      nonce: 'abc123',
      error: 'PROVIDER_DISABLED',
    })
  })

  it('ignores another action and a callback with no nonce', () => {
    expect(readReauthCallback('?auth-action=sso-linked')).toBeNull()
    expect(readReauthCallback('?auth-action=sso-reauthenticated')).toBeNull()
  })
})

describe('reauthCallbackUrl', () => {
  it('lands on its own route and drops the opener query and hash', () => {
    setLocation('?doc=42', '/rblocks/editor')
    const url = new URL(reauthCallbackUrl('nonce-1'))
    expect(url.pathname).toBe('/rblocks/editor/reauth')
    expect(url.searchParams.get('doc')).toBeNull()
    expect(url.searchParams.get('reauth-nonce')).toBe('nonce-1')
    expect(url.searchParams.get('auth-action')).toBe('sso-reauthenticated')
  })

  it('appends a single segment to a path that ends in a slash', () => {
    setLocation('', '/rblocks/editor/')
    expect(new URL(reauthCallbackUrl('nonce-2')).pathname).toBe(
      '/rblocks/editor/reauth',
    )
  })
})

describe('reportReauthPopupResult', () => {
  it('posts the outcome to the opener at our own origin and closes', () => {
    const postMessage = vi.fn()
    const close = vi.fn()
    setLocation(`${CALLBACK}&error=USER_BANNED`)
    Object.defineProperty(window, 'opener', {
      configurable: true,
      value: { postMessage },
    })
    Object.defineProperty(window, 'close', { configurable: true, value: close })

    reportReauthPopupResult()

    expect(postMessage).toHaveBeenCalledWith(
      { type: REAUTH_POPUP_MESSAGE, nonce: 'abc123', error: 'USER_BANNED' },
      'https://app.example',
    )
    expect(close).toHaveBeenCalled()
  })

  it('posts nothing without a nonce but still closes', () => {
    const postMessage = vi.fn()
    const close = vi.fn()
    setLocation('?auth-action=sso-reauthenticated')
    Object.defineProperty(window, 'opener', {
      configurable: true,
      value: { postMessage },
    })
    Object.defineProperty(window, 'close', { configurable: true, value: close })

    reportReauthPopupResult()

    expect(postMessage).not.toHaveBeenCalled()
    expect(close).toHaveBeenCalled()
  })
})

describe('isReauthPopupMessage', () => {
  it('rejects anything that is not our message shape', () => {
    expect(isReauthPopupMessage(null)).toBe(false)
    expect(isReauthPopupMessage('ok')).toBe(false)
    expect(isReauthPopupMessage({ type: 'other', nonce: 'a' })).toBe(false)
    expect(isReauthPopupMessage({ type: REAUTH_POPUP_MESSAGE })).toBe(false)
    expect(
      isReauthPopupMessage({ type: REAUTH_POPUP_MESSAGE, nonce: 'a' }),
    ).toBe(true)
  })
})
