'use client'

import { useCallback, useState } from 'react'

import { useAuthClient } from '#app/auth/client.jsx'
import { widenedAuthorizeQuery } from '#auth-actions'

import { parseUrlWithoutRedirect } from '../parse-url-without-redirect.js'
import { useAuthErrorMessage } from '../use-auth-error-message.js'
import { messages } from './authorize-app-route.lang.js'
import { isAuthorizeRedirect } from './authorize-request.js'

type AuthClient = ReturnType<typeof useAuthClient>

async function signedQueryFor(
  authClient: AuthClient,
  oauthQuery: string,
  scopes: string[],
) {
  const widened = widenedAuthorizeQuery(oauthQuery, scopes)
  if (!widened) return oauthQuery
  const { data } = await authClient.$fetch<{ url?: string }>(
    `/oauth2/authorize?${widened}`,
    {
      method: 'GET',
      headers: { accept: 'application/json' },
      jsonParser: parseUrlWithoutRedirect,
    },
  )
  const search = URL.parse(data?.url ?? '')?.search ?? ''
  return isAuthorizeRedirect(search) ? search.slice(1) : null
}

export function useConsentDecision(oauthQuery: string) {
  const authClient = useAuthClient()
  const resolveAuthError = useAuthErrorMessage()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const decide = useCallback(
    async (accept: boolean, scopes: string[]) => {
      setSubmitting(true)
      setError(null)
      let redirecting = false
      try {
        const signed = await signedQueryFor(authClient, oauthQuery, scopes)
        if (signed === null) {
          setError(resolveAuthError({}, messages.consentFailed))
          return
        }
        const { data, error: consentError } = await authClient.oauth2.consent({
          accept,
          scope: scopes.length > 0 ? scopes.join(' ') : undefined,
          oauth_query: signed,
        })
        if (data?.url) {
          redirecting = true
          window.location.assign(data.url)
        } else {
          setError(resolveAuthError(consentError ?? {}, messages.consentFailed))
        }
      } finally {
        setSubmitting(redirecting)
      }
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
