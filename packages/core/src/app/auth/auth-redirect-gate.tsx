'use client'

import { useEffect, useRef, useState } from 'react'

import { useIntl } from 'react-intl'
import { Navigate, Outlet } from 'react-router'

import { useSession } from '#app/auth/client.jsx'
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
import { useToast } from '#ui/toast'

import { messages } from './auth-redirect-gate.lang.js'
import { isAuthorizeRedirect } from './authorize-app/authorize-request.js'
import { ssoErrorMessage } from './sso/sso-error-message.js'
import { messages as ssoMessages } from './sso/sso.lang.js'

interface AuthRedirect {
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

function readAuthRedirect() {
  if (typeof window === 'undefined') return null
  return resolveAuthRedirect(window.location.search)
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
  if (redirect.action === INVITE && !redirect.token) {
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
      to: `${EMAIL_CHANGED_PATH}?error=${encodeURIComponent(redirect.error)}`,
    }
  }
  const to = COMPLETION_TARGETS[String(redirect.action)]
  return to ? { to } : null
}

function stripRealSearch() {
  if (!window.location.search) return
  const { pathname, hash } = window.location
  window.history.replaceState(null, '', `${pathname}${hash}`)
}

function useRedirectAnnouncement(redirect: AuthRedirect | null) {
  const intl = useIntl()
  const { data: session } = useSession()
  const toast = useToast()
  const announced = useRef(false)

  useEffect(() => {
    if (!redirect || announced.current) return
    announced.current = true
    if (redirect.action === EMAIL_CHANGE_COMPLETED && !redirect.error) {
      toast.add({
        title: intl.formatMessage(messages.emailUpdatedTitle),
        description: session
          ? undefined
          : intl.formatMessage(messages.emailUpdatedDescription),
        type: 'success',
      })
    } else if (redirect.action === SSO_LINKED) {
      toast.add(
        redirect.error
          ? {
              title: intl.formatMessage(ssoMessages.accountLinkFailed),
              description: ssoErrorMessage(intl, redirect.error),
              type: 'error',
            }
          : {
              title: intl.formatMessage(ssoMessages.accountLinked),
              type: 'success',
            },
      )
    }
  }, [redirect, intl, session, toast])
}

export function AuthRedirectGate() {
  const [redirect] = useState(readAuthRedirect)
  const [pendingTarget, setPendingTarget] = useState(() =>
    redirect ? targetFor(redirect) : null,
  )

  useEffect(() => {
    if (redirect && !redirect.oauth) stripRealSearch()
  }, [redirect])

  useEffect(() => {
    if (pendingTarget !== null) setPendingTarget(null)
  }, [pendingTarget])

  useRedirectAnnouncement(redirect)

  if (pendingTarget) {
    return (
      <Navigate to={pendingTarget.to} state={pendingTarget.state} replace />
    )
  }

  return <Outlet />
}
