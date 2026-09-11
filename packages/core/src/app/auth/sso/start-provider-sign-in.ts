import { AUTH_ACTION_PARAM, SSO_ERROR } from '#auth-actions'

interface SsoStart {
  url: string
  redirect: boolean
}

interface SsoClient {
  $fetch: (
    path: string,
    options: { method: 'POST'; body: Record<string, string> },
  ) => Promise<{ data: SsoStart | null; error: unknown }>
}

function withAction(url: string, action: string | undefined) {
  const target = new URL(url)
  target.searchParams.delete(AUTH_ACTION_PARAM)
  target.searchParams.delete('error')
  target.searchParams.delete('error_description')
  if (action) target.searchParams.set(AUTH_ACTION_PARAM, action)
  return target.toString()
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
  const { data, error } = await authClient.$fetch('/sign-in/sso', {
    method: 'POST',
    body: {
      providerId,
      callbackURL: withAction(here, successAction),
      errorCallbackURL: withAction(here, successAction ?? SSO_ERROR),
    },
  })
  if (error || !data?.url) return false
  window.location.assign(data.url)
  return true
}
