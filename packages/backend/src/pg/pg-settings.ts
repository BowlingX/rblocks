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
import { MACHINE_PERMISSIONS } from '../lib/oauth-scopes.js'
import {
  appPermissionsForRole,
  DEFAULT_ROLE,
  grantedPermissions,
} from '../lib/permissions.js'
import { currentUserIdentity } from './user-role.js'

/** `jwt.claims.role` for a machine client — no user sits behind it. */
export const SERVICE_ROLE = 'service'

export const INVALID_BEARER_MESSAGE = 'Invalid or expired access token'

export type BasePgSettings = AppPgSettings | null | undefined

type AuthApi = (typeof auth)['api']

function extractBearerToken(headers: Headers): string | null {
  const value = headers.get('authorization')
  if (!value) return null
  const match = /^Bearer\s+(.+)$/iu.exec(value)
  return match?.[1] ?? null
}

// MCP clients audience-bind tokens to the MCP endpoint (RFC 8707), so GraphQL
// must accept that audience too. Safe only while MCP ships in this deployment;
// separate hosting would need an RFC 8693 exchange instead.
const ACCEPTED_AUDIENCES = [config.AUTH_AUDIENCE, ...config.MCP_RESOURCES]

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
        audience: ACCEPTED_AUDIENCES,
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
): Promise<AppPgSettings | null> {
  const session = await authInstance.api.getSession({ headers })
  if (!session) return null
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

export function readClaim(claims: JWTPayload, name: string): string | null {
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
): Promise<JWTPayload | null> {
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
 * The user a delegated bearer token acts for; null for machine clients (no
 * `sub`) or a since-removed/banned user. Permissions are re-derived from the
 * live role, not copied from the token, so a demotion takes effect immediately.
 */
export async function resolveBearerIdentity(
  claims: JWTPayload,
  pool: Pool,
): Promise<BearerIdentity | null> {
  // Only authorization_code tokens carry `sub`; machine clients have `azp` alone.
  const subject = readClaim(claims, 'sub')
  if (!subject) return null

  const identity = await currentUserIdentity(pool, subject)
  if (!identity) return null

  return {
    userId: subject,
    clientId: readClaim(claims, 'azp'),
    role: identity.role,
    email: identity.email,
    name: identity.name,
    permissions: grantedPermissions(
      readClaim(claims, 'scope') ?? '',
      appPermissionsForRole(identity.role),
    ),
  }
}

function machineBearerSettings(
  claims: JWTPayload,
  base: BasePgSettings,
): AppPgSettings {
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
): Promise<AppPgSettings | null> {
  const claims = await verifiedBearerClaims(headers, authInstance)
  if (!claims) return null
  if (!readClaim(claims, 'sub')) return machineBearerSettings(claims, base)

  if (!pool) throw new UnauthenticatedError(INVALID_BEARER_MESSAGE)
  const identity = await resolveBearerIdentity(claims, pool)
  if (!identity) throw new UnauthenticatedError(INVALID_BEARER_MESSAGE)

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

export function anonPgSettings(base?: BasePgSettings): AppPgSettings {
  return { ...base, role: config.DB_ROLE_ANON }
}

// The app role without user claims — anon lacks `app_private` schema usage.
export function servicePgSettings(base?: BasePgSettings): AppPgSettings {
  return { ...base, role: config.DB_ROLE_USER }
}

const SESSION_COOKIE_RE = new RegExp(
  `(?:^|;\\s*)(?:__Secure-)?${SESSION_TOKEN_COOKIE.replaceAll('.', String.raw`\.`)}=`,
  'u',
)

export function hasSessionCookie(headers: Headers): boolean {
  const cookie = headers.get('cookie')
  return cookie !== null && SESSION_COOKIE_RE.test(cookie)
}
