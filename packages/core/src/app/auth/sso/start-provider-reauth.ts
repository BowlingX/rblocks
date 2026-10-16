import { SsoSignInError } from '#auth-actions'

import {
  REAUTH_POPUP_NAME,
  isReauthPopupMessage,
  reauthCallbackUrl,
  reauthNonce,
} from './reauth-popup-contract.js'
import { type SsoClient, requestSsoStartUrl } from './start-provider-sign-in.js'

const POPUP_WIDTH = 500
const POPUP_HEIGHT = 600
const CLOSED_POLL_MS = 500
const CLOSE_GRACE_MS = 300
const TIMEOUT_MS = 300_000

export type ProviderReauthOutcome =
  | { status: 'confirmed' }
  | { status: 'blocked' }
  | { status: 'busy' }
  | { status: 'cancelled' }
  | { status: 'failed'; error: string | null }

interface ReauthClient extends SsoClient {
  getSession: () => Promise<{ data: { user: { id: string } } | null }>
}

let activePopup: Window | null = null

function popupFeatures() {
  const left = window.screenX + (window.outerWidth - POPUP_WIDTH) / 2
  const top = window.screenY + (window.outerHeight - POPUP_HEIGHT) / 2
  return `width=${POPUP_WIDTH},height=${POPUP_HEIGHT},left=${Math.round(left)},top=${Math.round(top)},popup=1`
}

type PopupResult =
  | { status: 'signed-in' }
  | { status: 'cancelled' }
  | { status: 'failed'; error: string | null }

function waitForPopup(popup: Window, nonce: string) {
  const { promise, resolve } = Promise.withResolvers<PopupResult>()
  let settled = false
  let graceTimer: ReturnType<typeof setTimeout> | undefined

  const settle = (result: PopupResult) => {
    if (settled) return
    settled = true
    window.removeEventListener('message', onMessage)
    clearInterval(poll)
    clearTimeout(timeout)
    clearTimeout(graceTimer)
    try {
      if (!popup.closed) popup.close()
    } catch {
      // A popup on a foreign origin may refuse to close; it is closing itself anyway.
    }
    activePopup = null
    resolve(result)
  }

  const onMessage = (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return
    if (event.source !== popup) return
    if (!isReauthPopupMessage(event.data)) return
    if (event.data.nonce !== nonce) return
    settle(
      event.data.error
        ? { status: 'failed', error: event.data.error }
        : { status: 'signed-in' },
    )
  }

  // The popup posts and closes in the same tick, so a bare `closed` poll can
  // win the race against the queued message; the grace period lets it land.
  const poll = setInterval(() => {
    if (!popup.closed) return
    clearInterval(poll)
    graceTimer = setTimeout(
      () => settle({ status: 'cancelled' }),
      CLOSE_GRACE_MS,
    )
  }, CLOSED_POLL_MS)

  const timeout = setTimeout(() => settle({ status: 'cancelled' }), TIMEOUT_MS)

  window.addEventListener('message', onMessage)
  return promise
}

/**
 * Re-authenticates the signed-in user through an identity provider in a popup,
 * leaving the calling page mounted so the blocked action can be retried in place.
 */
export async function startProviderReauth(
  authClient: ReauthClient,
  providerId: string,
  expectedUserId: string | undefined,
): Promise<ProviderReauthOutcome> {
  // Without a known user the identity check below can only fail, so do not
  // send anyone through the provider popup first.
  if (!expectedUserId) return { status: 'failed', error: null }
  if (activePopup && !activePopup.closed) {
    activePopup.focus()
    return { status: 'busy' }
  }
  const popup = window.open('about:blank', REAUTH_POPUP_NAME, popupFeatures())
  if (!popup) return { status: 'blocked' }
  activePopup = popup
  popup.focus()

  const nonce = reauthNonce()
  const callbackURL = reauthCallbackUrl(nonce)
  const started = await requestSsoStartUrl(authClient, {
    providerId,
    callbackURL,
    errorCallbackURL: callbackURL,
    // The backend counts the session fresh only for a recent `auth_time`.
    additionalParams: { prompt: 'login', max_age: '0' },
  })
  if (popup.closed) {
    activePopup = null
    return { status: 'cancelled' }
  }
  if (!started) {
    popup.close()
    activePopup = null
    return { status: 'failed', error: null }
  }
  popup.location.replace(started)

  const result = await waitForPopup(popup, nonce)
  if (result.status !== 'signed-in') return result

  const { data: session } = await authClient.getSession()
  if (!session || session.user.id !== expectedUserId) {
    return { status: 'failed', error: SsoSignInError.IdentityMismatch }
  }
  return { status: 'confirmed' }
}
