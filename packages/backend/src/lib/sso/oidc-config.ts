import type { OIDCConfig } from '@better-auth/sso'

import { isPublicRoutableHost } from '@better-auth/core/utils/host'
import {
  computeDiscoveryUrl,
  fetchDiscoveryDocument,
  normalizeDiscoveryUrls,
  selectTokenEndpointAuthMethod,
  validateDiscoveryDocument,
  validateDiscoveryUrl,
} from '@better-auth/sso'

import { config } from '#config.js'

import { DEFAULT_OIDC_SCOPES } from './config.js'

export interface OidcConfigInput {
  issuer: string
  clientId: string
  clientSecret?: string | null
  discoveryEndpoint?: string | null
  scopes?: readonly string[] | null
  pkce?: boolean | null
}

/** Only the operator's list may skip the library's DNS check: a public-looking name can resolve inward. */
function isOperatorTrusted(url: string) {
  const parsed = URL.parse(url)
  return parsed !== null && config.TRUSTED_ORIGINS.includes(parsed.origin)
}

/** Public HTTPS hosts pass; anything else only when the operator listed the origin in TRUSTED_ORIGINS. */
export function isAllowedProviderOrigin(url: string) {
  const parsed = URL.parse(url)
  if (parsed === null) return false
  if (isOperatorTrusted(url)) return true
  return parsed.protocol === 'https:' && isPublicRoutableHost(parsed.hostname)
}

function clientSettings(input: OidcConfigInput) {
  return {
    clientId: input.clientId,
    ...(input.clientSecret ? { clientSecret: input.clientSecret } : {}),
    pkce: input.pkce ?? true,
    scopes: input.scopes?.length ? [...input.scopes] : DEFAULT_OIDC_SCOPES,
    overrideUserInfo: false,
  }
}

const DISCOVERY_TIMEOUT_MS = 10_000

/** Reads the issuer's discovery document so sign-in never has to. */
export async function buildOidcConfig(
  input: OidcConfigInput,
): Promise<OIDCConfig> {
  const discoveryEndpoint =
    input.discoveryEndpoint || computeDiscoveryUrl(input.issuer)
  validateDiscoveryUrl(discoveryEndpoint, isAllowedProviderOrigin)
  const fetched = await fetchDiscoveryDocument(
    discoveryEndpoint,
    DISCOVERY_TIMEOUT_MS,
    isOperatorTrusted,
  )
  validateDiscoveryDocument(fetched, input.issuer)
  const document = normalizeDiscoveryUrls(
    fetched,
    input.issuer,
    isAllowedProviderOrigin,
  )
  return {
    issuer: document.issuer,
    discoveryEndpoint,
    authorizationEndpoint: document.authorization_endpoint,
    tokenEndpoint: document.token_endpoint,
    jwksEndpoint: document.jwks_uri,
    userInfoEndpoint: document.userinfo_endpoint,
    tokenEndpointAuthentication: selectTokenEndpointAuthMethod(document),
    ...clientSettings(input),
  }
}

/** The client-side settings alone, for an unchanged issuer whose stored endpoints stay. */
export function clientOidcSettings(input: OidcConfigInput) {
  return { issuer: input.issuer, ...clientSettings(input) }
}

export function providerCallbackUrl(providerId: string) {
  return `${config.AUTH_ISSUER}/sso/callback/${providerId}`
}
