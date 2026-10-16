import { SSO_ERROR } from '#auth-actions'

import { parseUrlWithoutRedirect } from '../parse-url-without-redirect.js'
import { withAction } from './auth-action-url.js'

export interface SsoClient {
  $fetch: (
    path: string,
    options: {
      method: 'POST'
      body: SsoStartRequest
      jsonParser: (text: string) => unknown
    },
  ) => Promise<{ data: { url?: string } | null; error: unknown }>
}

interface SsoStartRequest {
  providerId: string
  callbackURL: string
  errorCallbackURL: string
  additionalParams?: Record<string, string>
}

/** Asks the server where to send the browser for `providerId`; null when it refuses. */
export async function requestSsoStartUrl(
  authClient: SsoClient,
  body: SsoStartRequest,
) {
  const { data, error } = await authClient.$fetch('/sign-in/sso', {
    method: 'POST',
    body,
    jsonParser: parseUrlWithoutRedirect,
  })
  return error || !data?.url ? null : data.url
}

interface ProviderSignInOptions {
  successAction?: string
  /** Where the provider sends the browser back to; defaults to the current page */
  returnTo?: string
}

/**
 * Starts the redirect dance with an identity provider. Resolves false when
 * the server refuses; otherwise the browser leaves the page.
 */
export async function startProviderSignIn(
  authClient: SsoClient,
  providerId: string,
  {
    successAction,
    returnTo = window.location.href,
  }: ProviderSignInOptions = {},
) {
  const url = await requestSsoStartUrl(authClient, {
    providerId,
    callbackURL: withAction(returnTo, successAction),
    errorCallbackURL: withAction(returnTo, successAction ?? SSO_ERROR),
  })
  if (!url) return false
  window.location.assign(url)
  return true
}
