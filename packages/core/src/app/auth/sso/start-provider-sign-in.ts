import { SSO_ERROR } from '#auth-actions'

import { withAction } from './auth-action-url.js'

interface SsoStart {
  url: string
  redirect: boolean
}

export interface SsoClient {
  $fetch: (
    path: string,
    options: { method: 'POST'; body: Record<string, string> },
  ) => Promise<{ data: SsoStart | null; error: unknown }>
}

interface SsoStartRequest extends Record<string, string> {
  providerId: string
  callbackURL: string
  errorCallbackURL: string
}

/** Asks the server where to send the browser for `providerId`; null when it refuses. */
export async function requestSsoStartUrl(
  authClient: SsoClient,
  body: SsoStartRequest,
) {
  const { data, error } = await authClient.$fetch('/sign-in/sso', {
    method: 'POST',
    body,
  })
  return error || !data?.url ? null : data.url
}

/**
 * Starts the redirect dance with an identity provider. Resolves false when
 * the server refuses; otherwise the browser leaves the page.
 */
export async function startProviderSignIn(
  authClient: SsoClient,
  providerId: string,
  successAction?: string,
) {
  const here = window.location.href
  const url = await requestSsoStartUrl(authClient, {
    providerId,
    callbackURL: withAction(here, successAction),
    errorCallbackURL: withAction(here, successAction ?? SSO_ERROR),
  })
  if (!url) return false
  window.location.assign(url)
  return true
}
