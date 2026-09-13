import type { Permission } from '@rblocks/core/cms/static'
import type { JWTPayload } from 'jose'
import type { Pool } from 'pg'

import { verifyJwsAccessToken } from 'better-auth/oauth2'

import type { auth } from '../lib/auth.js'
import type { RoleName } from '../lib/permissions.js'
import type { AppPgSettings } from './types.js'

import { config } from '../config.js'
import { SESSION_TOKEN_COOKIE } from '../lib/auth.js'
import { UnauthenticatedError } from '../lib/graphql-errors.js'
import { OAUTH_RESOURCE_IDENTIFIERS } from '../lib/oauth-resources.js'
import { MACHINE_PERMISSIONS } from '../lib/oauth-scopes.js'
import {
  appPermissionsForRole,
  banInForce,
  DEFAULT_ROLE,
  grantedPermissions,
} from '../lib/permissions.js'
import { currentUserIdentity } from './user-role.js'

/** `jwt.claims.role` for a machine client — no user sits behind it. */
export const SERVICE_ROLE = 'service'

export const INVALID_BEARER_MESSAGE = 'Invalid or expired access token'

export const SECOND_FACTOR_REQUIRED_MESSAGE =
  'This account must enrol a second factor before its access tokens can be used'

export type BasePgSettings = AppPgSettings | null | undefined

type AuthApi = (typeof auth)['api']

function extractBearerToken(headers: Headers) {
  const value = headers.get('authorization')
  if (!value) return null
  const match = /^Bearer\s+(.+)$/iu.exec(value)
  return match?.[1] ?? null
}

async function tryVerifyServiceToken(
  token: string,
  authInstance: { api: Pick<AuthApi, 'getJwks'> },
) {
  try {
    return await verifyJwsAccessToken(token, {
      // better-auth only uses its 5-minute JWKS cache with a stable key object.
      jwksCacheKey: authInstance,
      jwksFetch: async () => {
        return await authInstance.api.getJwks({})
      },
      verifyOptions: {
        issuer: config.AUTH_ISSUER,
        audience: [...OAUTH_RESOURCE_IDENTIFIERS],
      },
    })
  } catch {
    return null
  }
}

export async function sessionPgSettings(
  headers: Headers,
  authInstance: { api: Pick<AuthApi, 'getSession'> },
  base?: BasePgSettings,
) {
  const session = await authInstance.api.getSession({ headers })
  if (!session) return null
  // better-auth checks `banned` only at session creation, so a live cookie
  // would otherwise outlive the ban; an expired temporary ban must not keep
  // rejecting it either.
  if (banInForce(session.user)) return null
  return {
    ...base,
    role: config.DB_ROLE_USER,
    'jwt.claims.user_id': session.user.id,
    'jwt.claims.email': session.user.email,
    'jwt.claims.name': session.user.name,
    'jwt.claims.role': session.user.role ?? DEFAULT_ROLE,
    'jwt.claims.permissions': session.permissions.join(' '),
  }
}

export function readClaim(claims: JWTPayload, name: string) {
  const value = claims[name]
  return typeof value === 'string' && value ? value : null
}

/**
 * Null when no bearer is presented; throws when one is presented but fails
 * verification, so an unverifiable bearer never silently falls through to anon.
 */
export async function verifiedBearerClaims(
  headers: Headers,
  authInstance: { api: Pick<AuthApi, 'getJwks'> },
) {
  const bearer = extractBearerToken(headers)
  if (!bearer) return null
  const claims = await tryVerifyServiceToken(bearer, authInstance)
  if (!claims) throw new UnauthenticatedError(INVALID_BEARER_MESSAGE)
  return claims
}

export interface BearerIdentity {
  userId: string
  /** The OAuth client acting on the user's behalf. */
  clientId: string | null
  role: RoleName
  email: string
  name: string
  permissions: Permission[]
}

/**
 * The user a delegated bearer token acts for; null for machine clients or a
 * since-removed/banned user. Permissions are re-derived from the live role, not
 * copied from the token, so a demotion takes effect immediately.
 */
export async function resolveBearerIdentity(claims: JWTPayload, pool: Pool) {
  const subject = delegatedSubject(claims)
  if (!subject) return null

  const identity = await currentUserIdentity(pool, subject)
  if (!identity) return null

  return {
    userId: subject,
    clientId: readClaim(claims, 'azp'),
    role: identity.role,
    email: identity.email,
    name: identity.name,
    secondFactorPending: identity.secondFactorPending,
    permissions: grantedPermissions(
      readClaim(claims, 'scope') ?? '',
      appPermissionsForRole(identity.role),
    ),
  }
}

/** Null when the client is its own subject: 1.7 sets `sub` to the client id on a machine token. */
function delegatedSubject(claims: JWTPayload) {
  const subject = readClaim(claims, 'sub')
  return subject && subject !== readClaim(claims, 'azp') ? subject : null
}

function machineBearerSettings(claims: JWTPayload, base: BasePgSettings) {
  const clientId = readClaim(claims, 'azp')
  if (!clientId) throw new UnauthenticatedError(INVALID_BEARER_MESSAGE)
  return {
    ...base,
    role: config.DB_ROLE_USER,
    'jwt.claims.user_id': clientId,
    'jwt.claims.client_id': clientId,
    'jwt.claims.role': SERVICE_ROLE,
    'jwt.claims.permissions': grantedPermissions(
      readClaim(claims, 'scope') ?? '',
      MACHINE_PERMISSIONS,
    ).join(' '),
  }
}

export async function bearerPgSettings(
  headers: Headers,
  authInstance: { api: Pick<AuthApi, 'getJwks'> },
  base?: BasePgSettings,
  pool?: Pool,
) {
  const claims = await verifiedBearerClaims(headers, authInstance)
  if (!claims) return null
  if (!delegatedSubject(claims)) return machineBearerSettings(claims, base)

  if (!pool) throw new UnauthenticatedError(INVALID_BEARER_MESSAGE)
  const identity = await resolveBearerIdentity(claims, pool)
  if (!identity) throw new UnauthenticatedError(INVALID_BEARER_MESSAGE)
  // Named rather than silently unprivileged, so a connector can say why it stopped.
  if (identity.secondFactorPending) {
    throw new UnauthenticatedError(SECOND_FACTOR_REQUIRED_MESSAGE)
  }

  return {
    ...base,
    role: config.DB_ROLE_USER,
    'jwt.claims.user_id': identity.userId,
    ...(identity.clientId ? { 'jwt.claims.client_id': identity.clientId } : {}),
    'jwt.claims.email': identity.email,
    'jwt.claims.name': identity.name,
    'jwt.claims.role': identity.role,
    'jwt.claims.permissions': identity.permissions.join(' '),
  }
}

export function anonPgSettings(base?: BasePgSettings) {
  return { ...base, role: config.DB_ROLE_ANON }
}

/** Not a generated user id, so no account can hold it. */
export const CLI_ACTOR = 'system:cli'

const CLI_ROLE: RoleName = 'admin'

/**
 * The ops CLI acts with an administrator's permissions under an id that is not a
 * user account, so its changes are audited as system actions.
 */
export function cliPgSettings(base?: BasePgSettings): AppPgSettings {
  return {
    ...base,
    role: config.DB_ROLE_USER,
    'jwt.claims.user_id': CLI_ACTOR,
    'jwt.claims.role': CLI_ROLE,
    'jwt.claims.permissions': appPermissionsForRole(CLI_ROLE).join(' '),
  }
}

// The app role without user claims — anon lacks `app_private` schema usage.
export function servicePgSettings(base?: BasePgSettings) {
  return { ...base, role: config.DB_ROLE_USER }
}

const SESSION_COOKIE_RE = new RegExp(
  `(?:^|;\\s*)(?:__Secure-)?${SESSION_TOKEN_COOKIE.replaceAll('.', String.raw`\.`)}=`,
  'u',
)

export function hasSessionCookie(headers: Headers) {
  const cookie = headers.get('cookie')
  return cookie !== null && SESSION_COOKIE_RE.test(cookie)
}
