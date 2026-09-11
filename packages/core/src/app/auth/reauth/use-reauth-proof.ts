'use client'

import { useCallback, useState } from 'react'

import { useIntl } from 'react-intl'

import { useAuthClient, useSession } from '#app/auth/client.jsx'
import {
  type PasskeyErrorMessage,
  passkeyErrorMessage,
} from '#app/auth/passkey-error-message.js'
import { ssoErrorMessage } from '#app/auth/sso/sso-error-message.js'
import { startProviderReauth } from '#app/auth/sso/start-provider-reauth.js'

import { messages } from './reauth-methods.lang.js'

/** Runs one proof of identity and reports how it went. */
export function useReauthProof(
  onConfirmed: () => void,
  onBusyChange: (busy: boolean) => void,
) {
  const intl = useIntl()
  const authClient = useAuthClient()
  const { data: session } = useSession()
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<PasskeyErrorMessage | null>(null)
  const [wrongAccount, setWrongAccount] = useState(false)
  const expectedUserId = session?.user.id

  const start = useCallback(() => {
    setRunning(true)
    setError(null)
    onBusyChange(true)
  }, [onBusyChange])

  const stop = useCallback(() => {
    setRunning(false)
    onBusyChange(false)
  }, [onBusyChange])

  const runPasskey = useCallback(() => {
    const run = async () => {
      start()
      const { data, error: failure } = await authClient.signIn
        .passkey()
        .finally(stop)
      if (failure) {
        const code = 'code' in failure ? failure.code : undefined
        setError(passkeyErrorMessage(intl, code, messages.passkeyFailed))
        return
      }
      if (!data || data.user.id !== expectedUserId) {
        setWrongAccount(true)
        return
      }
      onConfirmed()
    }
    // A throw here would otherwise leave the dialog busy and unclosable.
    void run().catch((caught: unknown) => {
      console.error(caught)
      stop()
    })
  }, [authClient, expectedUserId, intl, onConfirmed, start, stop])

  const runProvider = useCallback(
    (providerId: string) => {
      const run = async () => {
        start()
        const outcome = await startProviderReauth(
          authClient,
          providerId,
          expectedUserId,
        ).finally(stop)
        if (outcome.status === 'confirmed') {
          authClient.refreshSession()
          onConfirmed()
          return
        }
        if (outcome.status === 'cancelled' || outcome.status === 'busy') return
        setError({
          message:
            outcome.status === 'blocked'
              ? intl.formatMessage(messages.popupBlocked)
              : ssoErrorMessage(intl, outcome.error),
          variant: 'destructive',
        })
      }
      void run().catch((caught: unknown) => {
        console.error(caught)
        stop()
      })
    },
    [authClient, expectedUserId, intl, onConfirmed, start, stop],
  )

  const confirmPassword = useCallback(
    (password: string) => authClient.reauthenticate({ password }),
    [authClient],
  )

  const clearError = useCallback(() => setError(null), [])

  return {
    running,
    error,
    wrongAccount,
    runPasskey,
    runProvider,
    confirmPassword,
    clearError,
  }
}
