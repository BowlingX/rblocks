import type { DBFieldAttribute } from '@better-auth/core/db'

import { ROLE_NAMES, type RoleName } from '@rblocks/core/auth-actions'
import * as z from 'zod'

export const ssoProviderAdditionalFields = {
  displayName: { type: 'string', required: true },
  enabled: { type: 'boolean', required: true, defaultValue: true },
  allowedDomains: { type: 'string[]', required: false },
  roleMapping: { type: 'json', required: false },
  createdBy: { type: 'string', required: false, input: false },
  createdAt: { type: 'date', required: false, input: false },
  updatedAt: { type: 'date', required: false, input: false },
} satisfies Record<string, DBFieldAttribute>

export const DEFAULT_OIDC_SCOPES = ['openid', 'email', 'profile']

const roleName = z.enum(ROLE_NAMES)

export const roleMappingSchema = z.object({
  claim: z.string().min(1),
  map: z.record(z.string(), roleName),
  default: roleName.optional(),
})

export type RoleMapping = z.infer<typeof roleMappingSchema>

export const ROLE_PRECEDENCE: readonly RoleName[] = ROLE_NAMES.toReversed()
