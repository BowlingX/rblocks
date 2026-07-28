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
  OAUTH_AUTHORIZE_PATH,
  PASSWORD_RESET,
  RESET_PASSWORD_PATH,
} from '#auth-actions'
import { useToast } from '#ui/toast'

import { messages } from './auth-redirect-gate.lang.js'
import { isAuthorizeRedirect } from './authorize-app/authorize-request.js'

interface AuthRedirect {
  action: string | null
  error: string | null
  token: string | null
  /** The OAuth provider's signed query must survive on `window.location.search`. */
  oauth: boolean
}

function readAuthRedirect(): AuthRedirect | null {
  if (typeof window === 'undefined') return null
  const search = window.location.search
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
  return `${RESET_PASSWORD_PATH}?${params}`
}

function targetFor(redirect: AuthRedirect) {
  if (redirect.oauth) return OAUTH_AUTHORIZE_PATH
  if (redirect.action === PASSWORD_RESET) return passwordResetTarget(redirect)
  if (redirect.error) {
    return `${EMAIL_CHANGED_PATH}?error=${encodeURIComponent(redirect.error)}`
  }
  return COMPLETION_TARGETS[String(redirect.action)] ?? null
}

function stripRealSearch() {
  if (!window.location.search) return
  const { pathname, hash } = window.location
  window.history.replaceState(null, '', `${pathname}${hash}`)
}

export function AuthRedirectGate() {
  const intl = useIntl()
  const { data: session } = useSession()
  const toast = useToast()
  const [redirect] = useState(readAuthRedirect)
  const [pendingTarget, setPendingTarget] = useState(() =>
    redirect ? targetFor(redirect) : null,
  )
  const announced = useRef(false)

  useEffect(() => {
    if (redirect && !redirect.oauth) stripRealSearch()
  }, [redirect])

  useEffect(() => {
    if (pendingTarget !== null) setPendingTarget(null)
  }, [pendingTarget])

  const completed = Boolean(
    redirect && !redirect.error && redirect.action === EMAIL_CHANGE_COMPLETED,
  )

  useEffect(() => {
    if (!completed || announced.current) return
    announced.current = true
    toast.add({
      title: intl.formatMessage(messages.emailUpdatedTitle),
      description: session
        ? undefined
        : intl.formatMessage(messages.emailUpdatedDescription),
      type: 'success',
    })
  }, [completed, intl, session, toast])

  if (pendingTarget) return <Navigate to={pendingTarget} replace />

  return <Outlet />
}
