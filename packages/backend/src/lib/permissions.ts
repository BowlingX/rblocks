import type { Permission } from '@rblocks/core/cms/static'

import { createAccessControl } from 'better-auth/plugins/access'
import {
  defaultStatements,
  adminAc,
  userAc,
} from 'better-auth/plugins/admin/access'

const content = ['read', 'write', 'read_published'] as const
const asset = ['read', 'write'] as const

const statement = {
  ...defaultStatements,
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
  publish: [],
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

const APP_PERMISSIONS: readonly Permission[] = [
  'content_read',
  'content_write',
  'content_read_published',
  'document_publish',
  'publish_read',
  'audit_read',
  'asset_read',
  'asset_write',
]

const BEARER_PERMISSIONS: readonly Permission[] = [
  'content_read_published',
  'publish_read',
]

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
  return APP_PERMISSIONS.filter((permission) => granted.has(permission))
}

export function permissionsFromScope(scope: string): string[] {
  return scope
    .split(' ')
    .filter(Boolean)
    .map((token) => token.replaceAll(':', '_'))
    .filter((permission): permission is Permission =>
      (BEARER_PERMISSIONS as readonly string[]).includes(permission),
    )
}

export function claimHasPermission(
  claim: string | null | undefined,
  permission: Permission,
): boolean {
  return claim != null && claim.split(' ').includes(permission)
}
