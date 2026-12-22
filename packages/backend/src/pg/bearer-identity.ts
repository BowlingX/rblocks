import type { Permission } from '@rblocks/core/cms/static'
import type { JWTPayload } from 'jose'
import type { Pool } from 'pg'

import { MACHINE_CLIENT_PERMISSIONS } from '#lib/oauth-scopes.js'
import {
  appPermissionsForRole,
  grantedPermissions,
  SERVICE_ROLE,
} from '#lib/permissions.js'

import type { SessionRole } from './types.js'

import { currentMachineIdentity } from './machine-identity.js'
import { currentUserIdentity } from './user-role.js'

export const SECOND_FACTOR_REQUIRED_MESSAGE =
  'This account must enrol a second factor before its access tokens can be used'

export function readClaim(claims: JWTPayload, name: string) {
  const value = claims[name]
  return typeof value === 'string' && value ? value : null
}

interface BearerIdentity {
  /** `machine` when a client_credentials client acts as its service identity. */
  kind: 'user' | 'machine'
  userId: string
  /** The OAuth client acting on the user's behalf, or the machine client itself. */
  clientId: string | null
  role: SessionRole
  /** Empty for machines, and unless the token holds the `email` scope. */
  email: string
  name: string
  permissions: Permission[]
  /** The most the caller could hold through this client. */
  grantable: Permission[]
  secondFactorPending: boolean
}

/** Null when the client is its own subject: 1.7 sets `sub` to the client id on a machine token. */
function delegatedSubject(claims: JWTPayload) {
  const subject = readClaim(claims, 'sub')
  return subject && subject !== readClaim(claims, 'azp') ? subject : null
}

async function resolveUserIdentity(
  subject: string,
  claims: JWTPayload,
  pool: Pool,
): Promise<BearerIdentity | null> {
  const clientId = readClaim(claims, 'azp')
  const identity = await currentUserIdentity(
    pool,
    subject,
    clientId,
    claims.iat ?? 0,
  )
  if (!identity) return null
  const ceiling = appPermissionsForRole(identity.role)
  const scope = readClaim(claims, 'scope') ?? ''
  return {
    kind: 'user',
    userId: subject,
    clientId,
    role: identity.role,
    email: scope.split(' ').includes('email') ? identity.email : '',
    name: identity.name,
    secondFactorPending: identity.secondFactorPending,
    permissions: grantedPermissions(scope, ceiling),
    grantable: identity.clientScopes
      ? grantedPermissions(identity.clientScopes.join(' '), ceiling)
      : ceiling,
  }
}

async function resolveMachineIdentity(
  clientId: string,
  claims: JWTPayload,
  pool: Pool,
): Promise<BearerIdentity | null> {
  const machine = await currentMachineIdentity(pool, clientId)
  if (!machine) return null
  const granted = grantedPermissions(
    machine.scopes.join(' '),
    MACHINE_CLIENT_PERMISSIONS,
  )
  return {
    kind: 'machine',
    userId: clientId,
    clientId,
    role: SERVICE_ROLE,
    email: '',
    name: machine.name,
    secondFactorPending: false,
    permissions: grantedPermissions(readClaim(claims, 'scope') ?? '', granted),
    grantable: granted,
  }
}

/**
 * The delegating user or machine client a bearer token acts as; null once that user
 * is removed or banned, the client is disabled or deleted, or the token predates a
 * revocation of the user's access or of their grant to the client. Permissions come
 * from the live role or grant, so a demotion takes effect immediately. A session JWT
 * names no client (`azp`) and is null too: it serves app routes, never the API.
 */
export function resolveBearerIdentity(claims: JWTPayload, pool: Pool) {
  const clientId = readClaim(claims, 'azp')
  if (!clientId) return Promise.resolve(null)
  const subject = delegatedSubject(claims)
  return subject
    ? resolveUserIdentity(subject, claims, pool)
    : resolveMachineIdentity(clientId, claims, pool)
}

/** The bearer's identity while it may still act; null once it was removed, banned or disabled, or awaits a second factor. */
export async function activeBearerIdentity(claims: JWTPayload, pool: Pool) {
  const identity = await resolveBearerIdentity(claims, pool)
  return identity && !identity.secondFactorPending ? identity : null
}
