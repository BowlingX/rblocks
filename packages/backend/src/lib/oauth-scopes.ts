import type { Permission } from '@rblocks/core/cms/static'

import {
  ALL_OAUTH_SCOPES,
  APP_CLIENT_SCOPES as SHARED_APP_CLIENT_SCOPES,
  IDENTITY_SCOPES,
  type IdentityScope,
  MACHINE_CLIENT_SCOPES as SHARED_MACHINE_CLIENT_SCOPES,
  type OAuthScope,
  OFFLINE_ACCESS_SCOPE,
  permissionsForScopeString,
  scopeForPermission,
  scopesForPermissions,
} from '@rblocks/core/auth-actions'

export type { OAuthScope }
export { IDENTITY_SCOPES, OFFLINE_ACCESS_SCOPE }

/** A permission scope, or one of the scopes that name a duration or an identity instead. */
export type ProviderScope =
  | OAuthScope
  | typeof OFFLINE_ACCESS_SCOPE
  | IdentityScope

export const PUBLISH_READ_SCOPE = scopeForPermission('publish_read')
export const CONTENT_READ_PUBLISHED_SCOPE = scopeForPermission(
  'content_read_published',
)
export const CONTENT_READ_SCOPE = scopeForPermission('content_read')
export const CONTENT_WRITE_SCOPE = scopeForPermission('content_write')
export const ASSET_READ_SCOPE = scopeForPermission('asset_read')
export const ASSET_WRITE_SCOPE = scopeForPermission('asset_write')
export const USER_MANAGE_SCOPE = scopeForPermission('user_manage')

/** What the host app's publish subscription needs. */
export const PUBLISH_CLIENT_SCOPES: OAuthScope[] = scopesForPermissions([
  'content_read_published',
  'publish_read',
])

// Upper bound only: effective grant is this ∩ the user's own permissions, re-checked per use.
export const USER_GRANTABLE_SCOPES: OAuthScope[] = [...ALL_OAUTH_SCOPES]

export const OAUTH_SCOPES: OAuthScope[] = [...ALL_OAUTH_SCOPES]

export const MACHINE_CLIENT_SCOPES: OAuthScope[] = [
  ...SHARED_MACHINE_CLIENT_SCOPES,
]

/** The ceiling of a machine token; within it, the client's current grant decides. */
export const MACHINE_CLIENT_PERMISSIONS: readonly Permission[] =
  permissionsForScopeString(MACHINE_CLIENT_SCOPES.join(' '))

/** Scopes an authorization-code client may hold, identity included. */
export const APP_CLIENT_SCOPES: string[] = [...SHARED_APP_CLIENT_SCOPES]

// `openid` is what turns the provider into an OIDC server: without it the
// plugin serves neither the discovery document nor userinfo.
export const OAUTH_PROVIDER_SCOPES: ProviderScope[] = [
  ...OAUTH_SCOPES,
  ...IDENTITY_SCOPES,
  OFFLINE_ACCESS_SCOPE,
]

// Identity scopes stay out: a self-registered connector has no business
// learning who signed in.
export const CLIENT_REGISTRATION_ALLOWED_SCOPES: ProviderScope[] = [
  ...USER_GRANTABLE_SCOPES,
  OFFLINE_ACCESS_SCOPE,
]

/** `/authorize` validates against a client's stored scopes, so the default must include `offline_access`. */
export const CLIENT_REGISTRATION_DEFAULT_SCOPES: ProviderScope[] = [
  CONTENT_READ_SCOPE,
  CONTENT_WRITE_SCOPE,
  ASSET_READ_SCOPE,
  ASSET_WRITE_SCOPE,
  OFFLINE_ACCESS_SCOPE,
]

/**
 * What a self-registered client (DCR or CIMD) is stored with, whatever its registration asked for.
 *
 * Note: Codex requests every scope of the authorization server metadata, `IDENTITY_SCOPES` included,
 * where Claude requests the ones in `/.well-known/oauth-protected-resource`. Self-registered clients
 * never get `IDENTITY_SCOPES`, so narrowing drops them.
 */
export const SELF_REGISTERED_CLIENT_SCOPES: ProviderScope[] = [
  ...new Set(CLIENT_REGISTRATION_DEFAULT_SCOPES).union(
    new Set(CLIENT_REGISTRATION_ALLOWED_SCOPES),
  ),
]

export class ScopeError extends Error {}

export function assertValidScopes(
  scopes: string[],
  allowedScopes: readonly string[] = MACHINE_CLIENT_SCOPES,
) {
  if (scopes.length === 0) {
    throw new ScopeError(
      `At least one scope is required. Allowed scopes: ${allowedScopes.join(', ')}`,
    )
  }
  const allowed = new Set<string>(allowedScopes)
  const invalid = scopes.filter((scope) => !allowed.has(scope))
  if (invalid.length > 0) {
    throw new ScopeError(
      `Invalid scopes: ${invalid.join(', ')}. Allowed scopes: ${allowedScopes.join(', ')}`,
    )
  }
}
