import type { Permission } from '@rblocks/core/cms/static'

import {
  type OAuthScope,
  permissionsForScopeString,
  scopesForPermissions,
  USER_PERMISSIONS,
} from '@rblocks/core/auth-actions'
import { createAccessControl } from 'better-auth/plugins/access'
import {
  defaultStatements,
  adminAc,
  userAc,
} from 'better-auth/plugins/admin/access'

const content = ['read', 'write', 'read_published'] as const
const asset = ['read', 'write'] as const

const userAdmin = [...defaultStatements.user, 'manage'] as const

const statement = {
  ...defaultStatements,
  user: userAdmin,
  content,
  asset,
  document: ['publish'],
  publish: ['read'],
  audit: ['read'],
} as const

export const ac = createAccessControl(statement)

export const user = ac.newRole({
  ...userAc.statements,
  content,
  asset,
  document: [],
  publish: ['read'],
  audit: [],
})

export const publisher = ac.newRole({
  ...userAc.statements,
  content,
  asset,
  document: ['publish'],
  publish: ['read'],
  audit: [],
})

export const admin = ac.newRole({
  ...adminAc.statements,
  user: userAdmin,
  content,
  asset,
  document: ['publish'],
  publish: ['read'],
  audit: ['read'],
})

export const roles = {
  user,
  publisher,
  admin,
}

export type RoleName = keyof typeof roles

export const DEFAULT_ROLE: RoleName = 'user'

/** Role of a machine client's own identity: never signs in, never managed as a user. */
export const SERVICE_ROLE = 'service'

export interface BannableUser {
  banned?: boolean | null
  banExpires?: Date | string | null
}

/** Mirrors `app_private.user_is_banned`: set, and either permanent or not yet expired. */
export function banInForce({ banned, banExpires }: BannableUser) {
  if (!banned) return false
  return !banExpires || new Date(banExpires) > new Date()
}

export function isRoleName(name: string): name is RoleName {
  return Object.hasOwn(roles, name)
}

export const CONTENT_READ_PERMISSIONS: readonly Permission[] = [
  'content_read',
  'content_read_published',
]

export function permissionsForRole(name: string): string[] {
  const granted = new Set<string>()
  for (const part of name.split(',')) {
    const role = roles[part.trim() as RoleName]
    if (!role) continue
    for (const [resource, actions] of Object.entries(role.statements)) {
      for (const action of actions as readonly string[]) {
        granted.add(`${resource}_${action}`)
      }
    }
  }
  return [...granted]
}

export function appPermissionsForRole(name: string): Permission[] {
  const granted = new Set(permissionsForRole(name))
  return USER_PERMISSIONS.filter((permission) => granted.has(permission))
}

// Re-derived per request so a role change takes effect before the token expires.
export function grantedPermissions(
  scope: string,
  ceiling: readonly Permission[],
): Permission[] {
  const allowed = new Set(ceiling)
  return permissionsForScopeString(scope).filter((permission) =>
    allowed.has(permission),
  )
}

/** What a session holds: its user's role, capped by the scopes of the token a handed-off session continues. */
export function sessionPermissions(
  role: string,
  grantScope: string | null | undefined,
): Permission[] {
  const ceiling = appPermissionsForRole(role)
  return grantScope == null ? ceiling : grantedPermissions(grantScope, ceiling)
}

/** Scopes a user holding `role` is able to delegate to an application. */
export function grantableScopesForRole(name: string): OAuthScope[] {
  return scopesForPermissions(appPermissionsForRole(name))
}

export function claimHasPermission(
  claim: string | null | undefined,
  permission: Permission,
): boolean {
  return claim != null && claim.split(' ').includes(permission)
}
