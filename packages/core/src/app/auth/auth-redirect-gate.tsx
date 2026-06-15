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
  PASSWORD_RESET,
  RESET_PASSWORD_PATH,
} from '#auth-actions'
import { useToast } from '#ui/toast'

import { messages } from './auth-redirect-gate.lang.js'

interface AuthRedirect {
  action: string | null
  error: string | null
  token: string | null
}

function readAuthRedirect(): AuthRedirect | null {
  if (typeof window === 'undefined') return null
  const params = new URLSearchParams(window.location.search)
  const action = params.get(AUTH_ACTION_PARAM)
  const error = params.get('error')
  const token = params.get('token')
  if (!action && !error) return null
  return { action, error, token }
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
    if (redirect) stripRealSearch()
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
