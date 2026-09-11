/**
 * Mirrors `validateClientRedirectUri` in
 * `@better-auth/oauth-provider/dist/authorize-*.mjs`: clients are inserted
 * through SQL rather than the plugin's own endpoint, and a URI the authorize
 * endpoint would refuse must never be storable. The admin form checks the
 * shape as it is typed; the backend enforces the whole rule on write.
 */

export type ApplicationType = 'web' | 'native'

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1'])

const FORBIDDEN_NATIVE_SCHEMES = new Set([
  'file:',
  'ftp:',
  'mailto:',
  'javascript:',
  'data:',
  'vbscript:',
])

export class RedirectUriError extends Error {}

const isLoopbackHost = (hostname: string) =>
  LOOPBACK_HOSTS.has(hostname) || hostname === '[::1]'

/** A private-use scheme has to be a reverse-domain name, e.g. `com.example.app:/callback`. */
const isReverseDomainScheme = (protocol: string) =>
  protocol.slice(0, -1).includes('.')

function assertWeb(url: URL, redirectUri: string) {
  if (url.protocol !== 'https:' || isLoopbackHost(url.hostname)) {
    throw new RedirectUriError(
      `Web clients need an https redirect URI on a non-loopback host: ${redirectUri}`,
    )
  }
}

function assertNative(url: URL, redirectUri: string) {
  if (url.protocol === 'https:') {
    if (isLoopbackHost(url.hostname)) {
      throw new RedirectUriError(
        `Native clients must not use https loopback redirect URIs: ${redirectUri}`,
      )
    }
    return
  }
  if (url.protocol === 'http:') {
    if (!isLoopbackHost(url.hostname)) {
      throw new RedirectUriError(
        `Native clients may use http only on localhost, 127.0.0.1 or [::1]: ${redirectUri}`,
      )
    }
    return
  }
  if (
    FORBIDDEN_NATIVE_SCHEMES.has(url.protocol) ||
    !isReverseDomainScheme(url.protocol)
  ) {
    throw new RedirectUriError(
      `Native clients may use a reverse-domain private-use scheme, e.g. com.example.app:/callback: ${redirectUri}`,
    )
  }
}

/** The part of the rule that holds for every application type. */
export function validateRedirectUriShape(redirectUri: string) {
  let url: URL
  try {
    url = new URL(redirectUri)
  } catch {
    throw new RedirectUriError(`Not a valid URL: ${redirectUri}`)
  }
  if (redirectUri.includes('#') || url.username || url.password) {
    throw new RedirectUriError(
      `A redirect URI must carry no fragment and no credentials: ${redirectUri}`,
    )
  }
  return url
}

export function validateRedirectUri(
  redirectUri: string,
  applicationType: ApplicationType,
) {
  const url = validateRedirectUriShape(redirectUri)
  if (applicationType === 'web') assertWeb(url, redirectUri)
  else assertNative(url, redirectUri)
}

export function validateRedirectUris(
  redirectUris: readonly string[],
  applicationType: ApplicationType,
) {
  if (redirectUris.length === 0) {
    throw new RedirectUriError('At least one redirect URI is required.')
  }
  for (const redirectUri of redirectUris) {
    validateRedirectUri(redirectUri, applicationType)
  }
}
