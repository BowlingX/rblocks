import type { Permission } from '@rblocks/core/cms/static'

import { FORBIDDEN_CODE, FORBIDDEN_MESSAGE } from '@rblocks/core/auth-actions'
import { SafeError } from 'postgraphile/grafast'

import type { AppPgSettings } from './types.js'

import { claimHasPermission } from '../lib/permissions.js'

export function settingsHavePermission(
  settings: AppPgSettings | null | undefined,
  permission: Permission | readonly Permission[],
) {
  const permissions = typeof permission === 'string' ? [permission] : permission
  const claim = settings?.['jwt.claims.permissions']
  return permissions.some((candidate) => claimHasPermission(claim, candidate))
}

/** Thrown from plans, where grafast keeps SafeError extensions through masking. */
export class ForbiddenError extends SafeError {
  constructor(message = FORBIDDEN_MESSAGE) {
    super(message, { code: FORBIDDEN_CODE })
    this.name = 'ForbiddenError'
  }
}
