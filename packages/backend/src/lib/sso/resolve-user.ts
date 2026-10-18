import type {
  SSOOptions,
  SSOUserResolution,
  SSOUserResolutionContext,
  SSOUserResolutionInput,
} from '@better-auth/sso'
import type { Pool } from 'pg'

import { SsoSignInError } from '@rblocks/core/auth-actions'
import { logger } from '@rblocks/core/logger'

import type { RoleName } from '../permissions.js'

import { banInForce, SERVICE_ROLE } from '../permissions.js'
import {
  ROLE_PRECEDENCE,
  type RoleMapping,
  roleMappingSchema,
} from './config.js'

type Database = SSOUserResolutionContext['database']

interface ProviderRow {
  enabled: boolean
  allowedDomains: string[] | string | null
  roleMapping: unknown
}

interface UserRow {
  id: string
  email: string
  role: string | null
  banned: boolean | null
  banExpires: Date | string | null
  emailVerified: boolean
}

function reject(code: string, message: string): SSOUserResolution {
  return { action: 'reject', code, message }
}

// Stored as jsonb but read back as a string by the adapter; a corrupt or
// truncated value must not fail the whole sign-in.
function parseJson(value: string): unknown {
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

function parseDomains(value: ProviderRow['allowedDomains']): string[] {
  if (Array.isArray(value)) return value
  if (typeof value === 'string') {
    const parsed = parseJson(value)
    return Array.isArray(parsed) ? (parsed as string[]) : []
  }
  return []
}

function emailDomainAllowed(email: string, domains: string[]) {
  if (domains.length === 0) return true
  const domain = email.slice(email.lastIndexOf('@') + 1).toLowerCase()
  return domains.some((allowed) => allowed.toLowerCase() === domain)
}

function parseRoleMapping(value: unknown): RoleMapping | null {
  if (value == null) return null
  const parsed = roleMappingSchema.safeParse(
    typeof value === 'string' ? parseJson(value) : value,
  )
  return parsed.success ? parsed.data : null
}

function claimValues(claims: Record<string, unknown>, claim: string) {
  const value = claims[claim]
  if (Array.isArray(value)) return value.map(String)
  return value == null ? [] : [String(value)]
}

export function mappedRole(
  mapping: RoleMapping,
  claims: Record<string, unknown>,
): RoleName | null {
  const matched = new Set(
    claimValues(claims, mapping.claim)
      .map((value) => mapping.map[value])
      .filter((role): role is RoleName => role !== undefined),
  )
  return (
    ROLE_PRECEDENCE.find((role) => matched.has(role)) ?? mapping.default ?? null
  )
}

// `app_private.set_user_role` checks and writes in one transaction, so a
// concurrent demotion cannot also see "another admin remains"; it raises
// BL008 instead, which leaves the mapped role unapplied.
async function applyRoleMapping(
  pool: Pool,
  provider: ProviderRow,
  user: UserRow,
  claims: Record<string, unknown>,
) {
  const mapping = parseRoleMapping(provider.roleMapping)
  if (!mapping) return
  const role = mappedRole(mapping, claims)
  if (!role || role === user.role) return
  try {
    await pool.query('select app_private.set_user_role($1, $2)', [
      user.id,
      role,
    ])
  } catch (error) {
    logger.warn(
      { err: error, userId: user.id, component: 'sso' },
      'Role mapping skipped',
    )
  }
}

async function findLinkedUser(
  database: Database,
  input: SSOUserResolutionInput,
  claims: Record<string, unknown>,
) {
  const account = await database.findOne<{ userId: string }>({
    model: 'account',
    where: [
      { field: 'providerId', value: input.providerId },
      { field: 'accountId', value: input.accountKey.accountId },
    ],
  })
  if (account) {
    return database.findOne<UserRow>({
      model: 'user',
      where: [{ field: 'id', value: account.userId }],
    })
  }
  const email = input.providerUser.email?.toLowerCase()
  if (!email) return null
  // Only a verified email may claim an existing account; an unverified one
  // would let anyone with that address at the provider take the account over.
  if (claims['email_verified'] !== true) {
    return reject(
      SsoSignInError.EmailNotVerified,
      'The identity provider has not verified this email address.',
    )
  }
  return database.findOne<UserRow>({
    model: 'user',
    where: [{ field: 'email', value: email }],
  })
}

function verifiedClaims(input: SSOUserResolutionInput) {
  return input.protocol === 'oidc' ? input.verifiedIdTokenClaims : {}
}

type Admission =
  | { provider: ProviderRow; user: UserRow }
  | ReturnType<typeof reject>

/** The provider must be enabled and the identity must map to an allowed, unbanned user. */
async function admit(
  database: Database,
  input: SSOUserResolutionInput,
  claims: Record<string, unknown>,
): Promise<Admission> {
  const provider = await database.findOne<ProviderRow>({
    model: 'ssoProvider',
    where: [{ field: 'providerId', value: input.providerId }],
  })
  if (!provider?.enabled) {
    return reject(
      SsoSignInError.ProviderDisabled,
      'This sign-in method is not available.',
    )
  }
  const user = await findLinkedUser(database, input, claims)
  if (user && 'action' in user) return user
  if (!user || user.role === SERVICE_ROLE) {
    return reject(
      SsoSignInError.NoMatchingAccount,
      'No account matches this identity. Ask an administrator to invite you.',
    )
  }
  if (!emailDomainAllowed(user.email, parseDomains(provider.allowedDomains))) {
    return reject(
      SsoSignInError.EmailDomainNotAllowed,
      'Accounts from this email domain cannot sign in through this provider.',
    )
  }
  if (banInForce(user)) {
    return reject(SsoSignInError.UserBanned, 'This account is banned.')
  }
  return { provider, user }
}

/**
 * Sign-in only: an identity either links to an invited or existing user or is
 * rejected, so the plugin never creates an account on its own.
 */
export function createResolveUser(
  pool: Pool,
): NonNullable<SSOOptions['resolveUser']> {
  return async (input, { database }) => {
    const claims = verifiedClaims(input)
    const admission = await admit(database, input, claims)
    if ('action' in admission) return admission
    const { provider, user } = admission

    await applyRoleMapping(pool, provider, user, claims)
    if (!user.emailVerified && claims['email_verified'] === true) {
      await database.update({
        model: 'user',
        where: [{ field: 'id', value: user.id }],
        update: { emailVerified: true, updatedAt: new Date() },
      })
    }

    return { action: 'link', userId: user.id, profile: 'preserve' }
  }
}
