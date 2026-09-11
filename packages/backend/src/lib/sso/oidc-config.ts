import type { OIDCConfig } from '@better-auth/sso'

import { isPublicRoutableHost } from '@better-auth/core/utils/host'
import { discoverOIDCConfig } from '@better-auth/sso'

import { config } from '../../config.js'

export const DEFAULT_OIDC_SCOPES = ['openid', 'email', 'profile']

export interface OidcConfigInput {
  issuer: string
  clientId: string
  clientSecret?: string | null
  discoveryEndpoint?: string | null
  scopes?: readonly string[] | null
  pkce?: boolean | null
}

/** Public hosts pass; private ones only when the operator listed the origin in TRUSTED_ORIGINS. */
export function isAllowedProviderOrigin(url: string) {
  const parsed = URL.parse(url)
  if (!parsed) return false
  return (
    isPublicRoutableHost(parsed.hostname) ||
    config.TRUSTED_ORIGINS.includes(parsed.origin)
  )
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

/** Reads the issuer's discovery document so sign-in never has to. */
export async function buildOidcConfig(
  input: OidcConfigInput,
): Promise<OIDCConfig> {
  const hydrated = await discoverOIDCConfig({
    issuer: input.issuer,
    discoveryEndpoint: input.discoveryEndpoint ?? undefined,
    isTrustedOrigin: isAllowedProviderOrigin,
  })
  return {
    issuer: hydrated.issuer,
    discoveryEndpoint: hydrated.discoveryEndpoint,
    authorizationEndpoint: hydrated.authorizationEndpoint,
    tokenEndpoint: hydrated.tokenEndpoint,
    jwksEndpoint: hydrated.jwksEndpoint,
    userInfoEndpoint: hydrated.userInfoEndpoint,
    tokenEndpointAuthentication:
      hydrated.tokenEndpointAuthentication ?? 'client_secret_basic',
    ...clientSettings(input),
  }
}

/** The client-side settings alone; `upsert_identity_provider` keeps the stored endpoints of an unchanged issuer. */
export function clientOidcSettings(input: OidcConfigInput) {
  return { issuer: input.issuer, ...clientSettings(input) }
}

export function providerCallbackUrl(providerId: string) {
  return `${config.AUTH_ISSUER}/sso/callback/${providerId}`
}
