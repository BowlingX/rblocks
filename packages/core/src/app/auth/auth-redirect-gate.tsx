'use client'

import { useEffect, useRef, useState } from 'react'

import { useIntl } from 'react-intl'
import { Navigate, Outlet } from 'react-router'

import { useSession } from '#app/auth/client.jsx'
import { EMAIL_CHANGE_COMPLETED, SSO_LINKED } from '#auth-actions'
import { useToast } from '#ui/toast'

import { messages } from './auth-redirect-gate.lang.js'
import {
  type AuthRedirect,
  resolveAuthRedirect,
  targetFor,
} from './auth-redirect.js'
import { ssoErrorMessage } from './sso/sso-error-message.js'
import { messages as ssoMessages } from './sso/sso.lang.js'

function readAuthRedirect() {
  if (typeof window === 'undefined') return null
  return resolveAuthRedirect(window.location.search)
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
