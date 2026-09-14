import type { Permission } from '#gql/graphql.js'

import {
  IDENTITY_SCOPES,
  OFFLINE_ACCESS_SCOPE,
  permissionForScope,
} from '#auth-actions'

const IDENTITY_SCOPE_SET = new Set<string>(IDENTITY_SCOPES)

/**
 * What a scope actually hands over: `permission` conveys authority the user
 * holds, `identity` only says who they are, and `session` only decides how
 * long the grant stays alive.
 */
export type ScopeKind = 'permission' | 'identity' | 'session'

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
    if (IDENTITY_SCOPE_SET.has(scope)) {
      return { scope, grantable: true, kind: 'identity' }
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
 * True when at least one of these grants delegates authority the user holds.
 */
export function conveysAuthority(grants: readonly ScopeGrant[]): boolean {
  return grants.some((grant) => grant.grantable && grant.kind === 'permission')
}

/**
 * True when there is something to hand over: authority, or the user's
 * identity. A request made up of durations alone carries nothing an API would
 * accept, so there is nothing to consent to.
 */
export function canGrant(grants: readonly ScopeGrant[]): boolean {
  return grants.some((grant) => grant.grantable && grant.kind !== 'session')
}
