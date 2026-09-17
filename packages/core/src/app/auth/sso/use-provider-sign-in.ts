'use client'

import { useCallback, useState } from 'react'

import { useIntl } from 'react-intl'

import { useAuthClient } from '#app/auth/client.jsx'

import { ssoErrorMessage } from './sso-error-message.js'
import { startProviderSignIn } from './start-provider-sign-in.js'

/** Starts sign-in with an identity provider; `error` is set when the server refuses to start it. */
export function useProviderSignIn(returnTo?: () => string) {
  const intl = useIntl()
  const authClient = useAuthClient()
  const [error, setError] = useState<string | null>(null)

  const onProviderSignIn = useCallback(
    (providerId: string) => {
      const start = async () => {
        const started = await startProviderSignIn(authClient, providerId, {
          returnTo: returnTo?.(),
        })
        if (!started) setError(ssoErrorMessage(intl, null))
      }
      void start()
    },
    [authClient, intl, returnTo],
  )

  return { onProviderSignIn, error }
}
