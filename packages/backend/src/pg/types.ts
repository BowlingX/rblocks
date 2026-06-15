import type { RoleName } from '#lib/permissions.js'

export type SessionRole = RoleName | 'service'

export interface AppPgSettings extends Record<string, string | undefined> {
  role?: string
  'jwt.claims.user_id'?: string
  'jwt.claims.email'?: string
  'jwt.claims.name'?: string
  'jwt.claims.role'?: SessionRole
  'jwt.claims.permissions'?: string
}
