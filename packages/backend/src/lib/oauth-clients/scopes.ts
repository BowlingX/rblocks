import { MACHINE_CLIENT_SCOPES } from '@rblocks/core/auth-actions'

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
