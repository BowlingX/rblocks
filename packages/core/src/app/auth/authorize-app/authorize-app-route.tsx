'use client'

import { useMemo, useState } from 'react'

import { useIntl } from 'react-intl'

import { useRedirecting, useSession } from '#app/auth/client.jsx'
import { LoginScreen } from '#app/layouts/app-layout/login-screen.jsx'
import { AppSkeleton } from '#app/ui/app-skeleton'

import { useCurrentUserPermissions } from '../use-current-user-permissions.js'
import { messages } from './authorize-app-route.lang.js'
import { AuthorizeAppScreen } from './authorize-app-screen.js'
import {
  type AuthorizeRequest,
  parseAuthorizeRequest,
} from './authorize-request.js'
import { extraScopes, resolveScopeGrants } from './granted-scopes.js'
import { InvalidAuthorizeRequest } from './invalid-authorize-request.js'
import { useClientMetadata } from './use-client-metadata.js'
import { useConsentDecision } from './use-consent-decision.js'

function useSignedInBeforeRedirect() {
  const { data, isInitialPending } = useSession()
  const redirecting = useRedirecting()
  const signedIn = Boolean(data)
  const [held, setHeld] = useState(signedIn)
  if (!redirecting && held !== signedIn) setHeld(signedIn)
  return {
    signedIn: redirecting ? held : signedIn,
    isInitialPending,
    redirecting,
  }
}

function AuthorizeConsent({ request }: { request: AuthorizeRequest }) {
  const { signedIn, isInitialPending, redirecting } =
    useSignedInBeforeRedirect()
  const { permissions } = useCurrentUserPermissions()
  const client = useClientMetadata(request.clientId, signedIn)
  const decision = useConsentDecision(request.oauthQuery)
  const grants = useMemo(
    () => resolveScopeGrants(request.scopes, permissions),
    [permissions, request.scopes],
  )
  const extras = useMemo(
    () =>
      request.widenable
        ? extraScopes(grants, permissions, client?.scopes ?? [])
        : [],
    [client, grants, permissions, request.widenable],
  )

  if (isInitialPending) return <AppSkeleton />
  if (!signedIn) {
    return redirecting ? (
      <AppSkeleton />
    ) : (
      <LoginScreen email={request.loginHint} />
    )
  }
  if (!client) return <AppSkeleton />

  return (
    <AuthorizeAppScreen
      client={client}
      grants={grants}
      extras={extras}
      redirect={request.redirect}
      {...decision}
    />
  )
}

export function AuthorizeAppRoute() {
  const intl = useIntl()
  const [request] = useState(() =>
    parseAuthorizeRequest(window.location.search),
  )

  if (!request) {
    return (
      <InvalidAuthorizeRequest
        message={intl.formatMessage(messages.invalidRequest)}
      />
    )
  }
  return <AuthorizeConsent request={request} />
}
