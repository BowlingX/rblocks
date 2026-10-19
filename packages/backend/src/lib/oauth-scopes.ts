import type { Permission } from '@rblocks/core/cms/static'

import {
  ALL_OAUTH_SCOPES,
  DELEGABLE_SCOPES,
  IDENTITY_SCOPES,
  type IdentityScope,
  MACHINE_CLIENT_SCOPES,
  type OAuthScope,
  OFFLINE_ACCESS_SCOPE,
  permissionsForScopeString,
  scopesForPermissions,
} from '@rblocks/core/auth-actions'

/** A permission scope, or one of the scopes that name a duration or an identity instead. */
type ProviderScope = OAuthScope | typeof OFFLINE_ACCESS_SCOPE | IdentityScope

/** What the host app's publish subscription needs. */
export const PUBLISH_CLIENT_SCOPES: OAuthScope[] = scopesForPermissions([
  'content_read_published',
  'publish_read',
])

/** The host app's machine client: publish subscription, draft preview reads and index spec sync. */
export const HOST_APP_CLIENT_SCOPES: OAuthScope[] = [
  ...PUBLISH_CLIENT_SCOPES,
  ...scopesForPermissions(['content_read', 'schema_sync']),
]

/** The ceiling of a machine token; within it, the client's current grant decides. */
export const MACHINE_CLIENT_PERMISSIONS: readonly Permission[] =
  permissionsForScopeString(MACHINE_CLIENT_SCOPES.join(' '))

// `openid` is what turns the provider into an OIDC server: without it the
// plugin serves neither the discovery document nor userinfo.
export const OAUTH_PROVIDER_SCOPES: ProviderScope[] = [
  ...ALL_OAUTH_SCOPES,
  ...IDENTITY_SCOPES,
  OFFLINE_ACCESS_SCOPE,
]

// Identity scopes stay out: a self-registered connector has no business
// learning who signed in. Upper bound only: the effective grant is this ∩ the
// user's own permissions, re-checked per use.
export const CLIENT_REGISTRATION_ALLOWED_SCOPES: ProviderScope[] = [
  ...DELEGABLE_SCOPES,
  OFFLINE_ACCESS_SCOPE,
]

/** `/authorize` validates against a client's stored scopes, so the default must include `offline_access`. */
export const CLIENT_REGISTRATION_DEFAULT_SCOPES: ProviderScope[] = [
  ...scopesForPermissions([
    'content_read',
    'content_write',
    'asset_read',
    'asset_write',
  ]),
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
