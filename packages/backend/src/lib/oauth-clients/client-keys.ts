import { isPublicRoutableHost } from '@better-auth/core/utils/host'
import { validatePublicClientJwks } from '@better-auth/oauth-provider/internal'

import { config } from '#config.js'

import { ClientFieldError } from './errors.js'

export interface ClientKeySource {
  jwks?: unknown
  jwksUri?: string | null
}

function isSingleJwk(input: unknown) {
  return typeof input === 'object' && input !== null && 'kty' in input
}

function publicJwksOf(input: unknown) {
  const result = validatePublicClientJwks(
    isSingleJwk(input) ? { keys: [input] } : input,
  )
  if (!result.valid) throw new ClientFieldError('jwks', result.error)
  return JSON.stringify(result.jwks)
}

function jwksUriProblem(uri: string, url: URL) {
  if (url.protocol !== 'https:') return 'must use https'
  if (url.username || url.password || uri.includes('#')) {
    return 'must not carry credentials or a fragment'
  }
  if (!isPublicRoutableHost(url.hostname)) return 'must point to a public host'
  if (!config.TRUSTED_ORIGINS.includes(url.origin)) {
    return `must be on an origin listed in TRUSTED_ORIGINS (${url.origin} is not)`
  }
  return null
}

/** Mirrors the checks the token endpoint applies before fetching the set. */
function trustedJwksUri(uri: string) {
  const url = URL.parse(uri)
  if (!url) throw new ClientFieldError('jwksUri', 'The JWKS URL is not a URL')
  const problem = jwksUriProblem(uri, url)
  if (problem) throw new ClientFieldError('jwksUri', `The JWKS URL ${problem}`)
  return url.href
}

/** A `private_key_jwt` client's key columns: an inline JWK Set or its URL. */
export function clientKeysOf({ jwks, jwksUri }: ClientKeySource) {
  if (jwks != null && jwksUri != null) {
    throw new ClientFieldError(
      'jwksUri',
      'Public keys and a JWKS URL are mutually exclusive',
    )
  }
  if (jwksUri != null) return { jwks: null, jwksUri: trustedJwksUri(jwksUri) }
  return { jwks: publicJwksOf(jwks), jwksUri: null }
}

export function hasClientKeys({ jwks, jwksUri }: ClientKeySource) {
  return jwks != null || jwksUri != null
}
