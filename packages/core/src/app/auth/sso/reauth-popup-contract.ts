import { authCallbackUrl } from '#app/auth/auth-callback-url.js'
import {
  AUTH_ACTION_PARAM,
  REAUTH_CALLBACK_SEGMENT,
  SSO_REAUTHENTICATED,
} from '#auth-actions'

import { withAction } from './auth-action-url.js'

export const REAUTH_POPUP_NAME = 'rblocks-reauth'
export const REAUTH_POPUP_MESSAGE = 'rblocks:sso-reauth'
export const REAUTH_NONCE_PARAM = 'reauth-nonce'

export interface ReauthPopupMessage {
  type: typeof REAUTH_POPUP_MESSAGE
  nonce: string
  error: string | null
}

interface ReauthPopupCallback {
  nonce: string
  error: string | null
}

export function reauthNonce() {
  return crypto.randomUUID()
}

/** The app-origin route the identity provider sends the popup back to. */
export function reauthCallbackUrl(nonce: string) {
  const base = new URL(authCallbackUrl())
  base.pathname = `${base.pathname.replace(/\/+$/u, '')}/${REAUTH_CALLBACK_SEGMENT}`
  base.searchParams.set(REAUTH_NONCE_PARAM, nonce)
  return withAction(base.toString(), SSO_REAUTHENTICATED)
}

export function readReauthCallback(search: string): ReauthPopupCallback | null {
  const params = new URLSearchParams(search)
  if (params.get(AUTH_ACTION_PARAM) !== SSO_REAUTHENTICATED) return null
  const nonce = params.get(REAUTH_NONCE_PARAM)
  return nonce ? { nonce, error: params.get('error') } : null
}

export function isReauthPopupMessage(
  data: unknown,
): data is ReauthPopupMessage {
  if (typeof data !== 'object' || data === null) return false
  const message = data as Partial<ReauthPopupMessage>
  return (
    message.type === REAUTH_POPUP_MESSAGE && typeof message.nonce === 'string'
  )
}

/**
 * Hands the outcome to the opener and closes. The message carries no credential:
 * the session cookie was set by the callback navigation itself, and the opener
 * re-reads the session from the server, so a forged message proves nothing.
 */
export function reportReauthPopupResult() {
  const callback = readReauthCallback(window.location.search)
  const opener = window.opener as Window | null
  if (callback && opener) {
    const message: ReauthPopupMessage = {
      type: REAUTH_POPUP_MESSAGE,
      nonce: callback.nonce,
      error: callback.error,
    }
    opener.postMessage(message, window.location.origin)
  }
  window.close()
}
