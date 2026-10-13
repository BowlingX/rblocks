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

function useProofAttempt(onBusyChange: (busy: boolean) => void) {
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<PasskeyErrorMessage | null>(null)

  const attempt = useCallback(
    <T>(ceremony: () => Promise<T>, settle: (outcome: T) => void) => {
      const stop = () => {
        setRunning(false)
        onBusyChange(false)
      }
      const run = async () => {
        setRunning(true)
        setError(null)
        onBusyChange(true)
        settle(await ceremony().finally(stop))
      }
      // A throw here would otherwise leave the dialog busy and unclosable.
      void run().catch((caught: unknown) => {
        console.error(caught)
        stop()
      })
    },
    [onBusyChange],
  )

  const clearError = useCallback(() => setError(null), [])
  return { running, error, setError, clearError, attempt }
}

/** Runs one proof of identity and reports how it went. */
export function useReauthProof(
  onConfirmed: () => void,
  onBusyChange: (busy: boolean) => void,
) {
  const intl = useIntl()
  const authClient = useAuthClient()
  const expectedUserId = useSession().data?.user.id
  const { attempt, setError, ...status } = useProofAttempt(onBusyChange)
  const [wrongAccount, setWrongAccount] = useState(false)

  const runPasskey = useCallback(() => {
    attempt(
      () => authClient.signIn.passkey(),
      ({ data, error: failure }) => {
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
      },
    )
  }, [attempt, authClient, expectedUserId, intl, onConfirmed, setError])

  const runProvider = useCallback(
    (providerId: string) => {
      attempt(
        () => startProviderReauth(authClient, providerId, expectedUserId),
        (result) => {
          if (result.status === 'confirmed') {
            authClient.refreshSession()
            onConfirmed()
            return
          }
          if (result.status === 'cancelled' || result.status === 'busy') return
          setError({
            message:
              result.status === 'blocked'
                ? intl.formatMessage(messages.popupBlocked)
                : ssoErrorMessage(intl, result.error),
            variant: 'destructive',
          })
        },
      )
    },
    [attempt, authClient, expectedUserId, intl, onConfirmed, setError],
  )

  const confirmPassword = useCallback(
    (password: string) => authClient.reauthenticate({ password }),
    [authClient],
  )

  return { ...status, wrongAccount, runPasskey, runProvider, confirmPassword }
}
