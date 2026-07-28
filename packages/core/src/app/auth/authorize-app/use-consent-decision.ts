'use client'

import { useCallback, useState } from 'react'

import { useAuthClient } from '#app/auth/client.jsx'

import { useAuthErrorMessage } from '../use-auth-error-message.js'
import { messages } from './authorize-app-route.lang.js'

export function useConsentDecision(oauthQuery: string) {
  const authClient = useAuthClient()
  const resolveAuthError = useAuthErrorMessage()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const decide = useCallback(
    async (accept: boolean, scopes: string[]) => {
      setSubmitting(true)
      setError(null)
      const { data, error: consentError } = await authClient.oauth2.consent({
        accept,
        // The endpoint rejects anything outside the original request.
        scope: scopes.join(' '),
        oauth_query: oauthQuery,
      })
      if (data?.url) {
        window.location.assign(data.url)
        return
      }
      setSubmitting(false)
      setError(resolveAuthError(consentError ?? {}, messages.consentFailed))
    },
    [authClient, oauthQuery, resolveAuthError],
  )

  const onAccept = useCallback(
    (scopes: string[]) => void decide(true, scopes),
    [decide],
  )
  const onDeny = useCallback(() => void decide(false, []), [decide])

  return { submitting, error, onAccept, onDeny }
}
