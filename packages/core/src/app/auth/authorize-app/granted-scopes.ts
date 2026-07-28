import type { Permission } from '#gql/graphql.js'

import { OFFLINE_ACCESS_SCOPE, permissionForScope } from '#auth-actions'

/**
 * What a scope actually hands over: `permission` conveys authority the user
 * holds, `session` only decides how long the grant stays alive.
 */
export type ScopeKind = 'permission' | 'session'

export interface ScopeGrant {
  scope: string
  /** False when the signed-in user's own permissions do not cover this scope. */
  grantable: boolean
  /** Whether ticking this scope delegates authority or merely extends the grant. */
  kind: ScopeKind
}

export function resolveScopeGrants(
  requested: readonly string[],
  permissions: readonly Permission[],
): ScopeGrant[] {
  const held = new Set(permissions)
  return requested.map((scope) => {
    if (scope === OFFLINE_ACCESS_SCOPE) {
      return { scope, grantable: true, kind: 'session' }
    }
    const permission = permissionForScope(scope)
    return {
      scope,
      grantable: permission !== null && held.has(permission),
      kind: 'permission',
    }
  })
}

export function grantableScopes(grants: readonly ScopeGrant[]): string[] {
  return grants.filter((grant) => grant.grantable).map((grant) => grant.scope)
}

/**
 * True when at least one of these grants delegates authority. A grant made up
 * of durations alone carries nothing an API would accept.
 */
export function conveysAuthority(grants: readonly ScopeGrant[]): boolean {
  return grants.some((grant) => grant.grantable && grant.kind === 'permission')
}
