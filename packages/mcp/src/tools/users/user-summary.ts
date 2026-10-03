import { ROLE_NAMES } from '@rblocks/core/auth-actions'
import * as z from 'zod'

import type {
  ManagedUserStatus,
  ManagedUserSummaryFragment,
} from '#gql/graphql.js'

export const USER_STATUSES = [
  'active',
  'invited',
  'invite_expired',
  'banned',
] as const satisfies readonly ManagedUserStatus[]

export const UserRoleSchema = z.enum(ROLE_NAMES)
export const UserStatusSchema = z.enum(USER_STATUSES)

export const UserSummarySchema = z.object({
  userId: z.string(),
  name: z.string(),
  email: z.string(),
  role: UserRoleSchema.nullable(),
  status: UserStatusSchema,
  createdAt: z.string(),
  lastSeenAt: z.string().nullable(),
})

export function userSummary(user: ManagedUserSummaryFragment) {
  return {
    userId: user.rowId,
    name: user.name ?? '',
    email: user.email ?? '',
    role: UserRoleSchema.nullable().catch(null).parse(user.role),
    status: UserStatusSchema.catch('active').parse(user.status),
    createdAt: user.createdAt ?? '',
    lastSeenAt: user.lastSeenAt ?? null,
  }
}
