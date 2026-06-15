'use client'

import { useCallback, useEffect } from 'react'

import { useAuthClient, useSession } from '#app/auth/client.jsx'

import { SessionExpiredDialog } from './session-expired-dialog.js'
import { useSessionExpiredStore } from './session-expired-store.js'
import { registerSessionExpiryChecker } from './session-expiry-reporter.js'

export function SessionExpired() {
  const authClient = useAuthClient()
  const { data } = useSession()
  const expired = useSessionExpiredStore((state) => state.expired)
  const hasSession = Boolean(data?.session)

  useEffect(() => {
    if (!hasSession) return
    return registerSessionExpiryChecker(async () => {
      const { data: fresh, error } = await authClient.getSession({
        query: { disableCookieCache: true },
      })
      return !fresh && !error
    })
  }, [authClient, hasSession])

  const reload = useCallback(() => {
    window.location.reload()
  }, [])

  return <SessionExpiredDialog open={expired} onReload={reload} />
}
