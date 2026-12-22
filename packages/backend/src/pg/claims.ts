import type { Permission } from '@rblocks/core/cms/static'

import { claimHasPermission } from '../lib/permissions.js'

export function settingsHavePermission(
  settings: Record<string, string | undefined> | null | undefined,
  permission: Permission | readonly Permission[],
) {
  const permissions = typeof permission === 'string' ? [permission] : permission
  const claim = settings?.['jwt.claims.permissions']
  return permissions.some((candidate) => claimHasPermission(claim, candidate))
}
