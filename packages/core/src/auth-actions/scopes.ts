import { uniq } from 'es-toolkit'

import type { Permission } from '#gql/types.js'

// Wire spelling of a permission; kept explicit since the reverse mapping is
// ambiguous (`content_read_published` could be `content:read:published`).
export const SCOPE_BY_PERMISSION = {
  content_read: 'content:read',
  content_write: 'content:write',
  content_read_published: 'content:read_published',
  document_publish: 'document:publish',
  publish_read: 'publish:read',
  audit_read: 'audit:read',
  asset_read: 'asset:read',
  asset_write: 'asset:write',
  user_manage: 'user:manage',
  schema_sync: 'schema:sync',
} as const satisfies Record<Permission, string>

export type OAuthScope = (typeof SCOPE_BY_PERMISSION)[Permission]

/**
 * Refresh-token scope; keeps the app working after its five-minute access
 * token expires. Deliberately excluded from `SCOPE_BY_PERMISSION` — it names
 * a duration, not an authority, so `permissionsForScopeString` drops it.
 */
export const OFFLINE_ACCESS_SCOPE = 'offline_access'

/**
 * OpenID Connect scopes: `openid` asks for the sign-in itself, `profile` and
 * `email` for claims about the person. Like `offline_access` they name an
 * identity rather than an authority, so `permissionsForScopeString` drops
 * them and a token holding only these can read nothing.
 */
export const IDENTITY_SCOPES = ['openid', 'profile', 'email'] as const

export type IdentityScope = (typeof IDENTITY_SCOPES)[number]

export const PERMISSION_BY_SCOPE = Object.fromEntries(
  Object.entries(SCOPE_BY_PERMISSION).map(([permission, scope]) => [
    scope,
    permission,
  ]),
) as Record<OAuthScope, Permission>

export const ALL_OAUTH_SCOPES: readonly OAuthScope[] =
  Object.values(SCOPE_BY_PERMISSION)

/** Scopes a client_credentials client may hold; user administration stays with signed-in admins. */
export const MACHINE_CLIENT_SCOPES: readonly OAuthScope[] =
  ALL_OAUTH_SCOPES.filter((scope) => scope !== SCOPE_BY_PERMISSION.user_manage)

/** Permissions a user role can hold; `schema_sync` belongs to machine clients only. */
export const USER_PERMISSIONS = [
  'content_read',
  'content_write',
  'content_read_published',
  'document_publish',
  'publish_read',
  'audit_read',
  'asset_read',
  'asset_write',
  'user_manage',
] as const satisfies readonly Permission[]

/** Scopes a user can delegate to an application; the grant stays capped by their role. */
export const DELEGABLE_SCOPES: readonly OAuthScope[] =
  scopesForPermissions(USER_PERMISSIONS)

/** Scopes an authorization-code client may hold: what a user can delegate, as for a self-registered client, plus identity and refresh. */
export const APP_CLIENT_SCOPES: readonly string[] = [
  ...DELEGABLE_SCOPES,
  ...IDENTITY_SCOPES,
  OFFLINE_ACCESS_SCOPE,
]

/** What the native editor may hold: editing, publishing, assets and the email address it shows the account by, without user administration, audit or schema sync. */
export const NATIVE_APP_SCOPES: readonly string[] = [
  ...scopesForPermissions([
    'content_read',
    'content_write',
    'document_publish',
    'publish_read',
    'asset_read',
    'asset_write',
  ]),
  'email',
  OFFLINE_ACCESS_SCOPE,
]

export function scopeForPermission(permission: Permission): OAuthScope {
  return SCOPE_BY_PERMISSION[permission]
}

export function permissionForScope(scope: string): Permission | null {
  return PERMISSION_BY_SCOPE[scope as OAuthScope] ?? null
}

export function scopesForPermissions(
  permissions: readonly Permission[],
): OAuthScope[] {
  return permissions.map((permission) => scopeForPermission(permission))
}

/** Permissions named by a space-separated scope string; unknown scopes are dropped. */
export function permissionsForScopeString(scope: string): Permission[] {
  return uniq(
    scope
      .split(' ')
      .map((token) => permissionForScope(token))
      .filter((permission): permission is Permission => permission !== null),
  )
}
