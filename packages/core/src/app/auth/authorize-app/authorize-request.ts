import { OAUTH_CLIENT_ID_PARAM, OAUTH_SIGNATURE_PARAM } from '#auth-actions'

export interface RedirectTarget {
  host: string
  /** The redirect stays on the user's device (RFC 8252 loopback), where any local process can receive it. */
  loopback: boolean
}

export interface AuthorizeRequest {
  clientId: string
  scopes: string[]
  /**
   * Where the flow returns to. From the signed `redirect_uri`, which the
   * server validated against the client's registration before signing — the
   * one identity claim an openly registered client cannot spoof.
   */
  redirect: RedirectTarget | null
  /** The signed query, forwarded verbatim — its signature covers every parameter. */
  oauthQuery: string
  /** False when the request demands a fresh sign-in, which re-issuing it for more scopes would skip. */
  widenable: boolean
}

const LOOPBACK_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]'])

function parseRedirectTarget(params: URLSearchParams) {
  const raw = params.get('redirect_uri')
  if (!raw) return null
  try {
    const { hostname } = new URL(raw)
    return { host: hostname, loopback: LOOPBACK_HOSTNAMES.has(hostname) }
  } catch {
    return null
  }
}

/** Whether a real query string carries the OAuth provider's signed authorization request. */
export function isAuthorizeRedirect(search: string) {
  const params = new URLSearchParams(search)
  return params.has(OAUTH_SIGNATURE_PARAM) && params.has(OAUTH_CLIENT_ID_PARAM)
}

export function parseAuthorizeRequest(search: string) {
  if (!isAuthorizeRedirect(search)) return null
  const params = new URLSearchParams(search)
  const clientId = params.get(OAUTH_CLIENT_ID_PARAM)
  if (!clientId) return null
  return {
    clientId,
    scopes: (params.get('scope') ?? '').split(' ').filter(Boolean),
    redirect: parseRedirectTarget(params),
    oauthQuery: search.startsWith('?') ? search.slice(1) : search,
    widenable:
      !(params.get('prompt') ?? '').split(' ').includes('login') &&
      !params.has('max_age'),
  }
}
