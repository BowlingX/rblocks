import {
  AUTH_ACTION_PARAM,
  EMAIL_CHANGE_COMPLETED,
  EMAIL_CHANGE_CONFIRMED,
  EMAIL_CHANGED_PATH,
  INVITE,
  OAUTH_AUTHORIZE_PATH,
  PASSWORD_RESET,
  RESET_PASSWORD_PATH,
  SSO_ERROR,
  SSO_LINKED,
  SSO_REAUTHENTICATED,
} from '#auth-actions'
import { withQuery } from '#utils/url'

import { isAuthorizeRedirect } from './authorize-app/authorize-request.js'

export interface AuthRedirect {
  action: string | null
  error: string | null
  token: string | null
  /** The OAuth provider's signed query must survive on `window.location.search`. */
  oauth: boolean
}

interface AuthRedirectTarget {
  to: string
  state?: unknown
}

export function resolveAuthRedirect(search: string): AuthRedirect | null {
  const params = new URLSearchParams(search)
  const action = params.get(AUTH_ACTION_PARAM)
  const error = params.get('error')
  const oauth = isAuthorizeRedirect(search)
  if (!action && !error && !oauth) return null
  return { action, error, token: params.get('token'), oauth }
}

const COMPLETION_TARGETS: Record<string, string> = {
  [EMAIL_CHANGE_CONFIRMED]: EMAIL_CHANGED_PATH,
  [EMAIL_CHANGE_COMPLETED]: '/',
}

function passwordResetTarget(redirect: AuthRedirect) {
  const params = new URLSearchParams()
  if (redirect.token) params.set('token', redirect.token)
  if (redirect.error) params.set('error', redirect.error)
  if (redirect.action === INVITE) params.set('invite', '1')
  return `${RESET_PASSWORD_PATH}?${params}`
}

export function targetFor(redirect: AuthRedirect): AuthRedirectTarget | null {
  if (redirect.oauth) return { to: OAUTH_AUTHORIZE_PATH }
  if (redirect.action === INVITE && !redirect.token && !redirect.error) {
    return { to: '/', state: { invite: true } }
  }
  if (redirect.action === PASSWORD_RESET || redirect.action === INVITE) {
    return { to: passwordResetTarget(redirect) }
  }
  if (redirect.action === SSO_ERROR) {
    return { to: '/', state: { ssoError: redirect.error } }
  }
  if (redirect.action === SSO_LINKED) return { to: '/' }
  // A re-auth callback only reaches the main window when the popup lost its
  // opener; without this it would fall through to the email-changed screen.
  if (redirect.action === SSO_REAUTHENTICATED) return { to: '/' }
  if (redirect.error) {
    return {
      to: withQuery(EMAIL_CHANGED_PATH, { error: redirect.error }),
    }
  }
  const to = COMPLETION_TARGETS[String(redirect.action)]
  return to ? { to } : null
}
