import type { Permission } from '@rblocks/core/cms/static'
import type { JWTPayload } from 'jose'
import type { Pool } from 'pg'

import { scopesForPermissions } from '@rblocks/core/auth-actions'
import { PREVIEW_PURPOSE, PREVIEW_TOKEN_TYPE } from '@rblocks/core/preview'
import { verifyJwsAccessToken } from 'better-auth/oauth2'
import {
  createLocalJWKSet,
  decodeJwt,
  decodeProtectedHeader,
  jwtVerify,
} from 'jose'

import type { AuthApi } from '../lib/auth.js'
import type { AppPgSettings, SessionRole } from './types.js'

import { config } from '../config.js'
import { SESSION_TOKEN_COOKIE } from '../lib/auth.js'
import { UnauthenticatedError } from '../lib/graphql-errors.js'
import { OAUTH_RESOURCE_IDENTIFIERS } from '../lib/oauth-resources.js'
import { MACHINE_CLIENT_PERMISSIONS } from '../lib/oauth-scopes.js'
import {
  appPermissionsForRole,
  banInForce,
  DEFAULT_ROLE,
  grantedPermissions,
  SERVICE_ROLE,
} from '../lib/permissions.js'
import { previewIdentity } from '../lib/preview-token.js'
import { currentMachineIdentity } from './machine-identity.js'
import { currentUserIdentity } from './user-role.js'

export const INVALID_BEARER_MESSAGE = 'Invalid or expired access token'

export const SECOND_FACTOR_REQUIRED_MESSAGE =
  'This account must enrol a second factor before its access tokens can be used'

export type BasePgSettings = AppPgSettings | null | undefined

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
    if (decodeProtectedHeader(token).typ === PREVIEW_TOKEN_TYPE) {
      const jwks = await authInstance.api.getJwks({})
      const { payload } = await jwtVerify(token, createLocalJWKSet(jwks), {
        issuer: config.AUTH_ISSUER,
        audience: config.AUTH_AUDIENCE,
        typ: PREVIEW_TOKEN_TYPE,
        requiredClaims: ['sub', 'iat', 'exp'],
      })
      return payload['purpose'] === PREVIEW_PURPOSE ? payload : null
    }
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

/**
 * The session behind `headers`, null once it ended or its user is banned. better-auth
 * checks `banned` only at session creation, and an expired temporary ban must not
 * keep rejecting the cookie.
 */
export async function activeSession(
  headers: Headers,
  authInstance: { api: Pick<AuthApi, 'getSession'> },
  query: { disableRefresh?: boolean } = {},
) {
  const session = await authInstance.api.getSession({ headers, query })
  return session && !banInForce(session.user) ? session : null
}

export async function sessionPgSettings(
  headers: Headers,
  authInstance: { api: Pick<AuthApi, 'getSession'> },
  base?: BasePgSettings,
) {
  const session = await activeSession(headers, authInstance)
  if (!session) return null
  return {
    ...base,
    role: config.DB_ROLE_USER,
    'jwt.claims.user_id': session.user.id,
    'jwt.claims.credential_kind': 'session' as const,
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
  /** `machine` when a client_credentials client acts as its service identity. */
  kind: 'user' | 'machine'
  userId: string
  /** The OAuth client acting on the user's behalf, or the machine client itself. */
  clientId: string | null
  role: SessionRole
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
  return {
    kind: 'user',
    userId: subject,
    clientId,
    role: identity.role,
    email: identity.email,
    name: identity.name,
    secondFactorPending: identity.secondFactorPending,
    permissions: grantedPermissions(readClaim(claims, 'scope') ?? '', ceiling),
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
 * from the live role or grant, so a demotion takes effect immediately.
 */
export function resolveBearerIdentity(claims: JWTPayload, pool: Pool) {
  if (claims['purpose'] === PREVIEW_PURPOSE)
    return previewIdentity(pool, claims)
  const subject = delegatedSubject(claims)
  if (subject) return resolveUserIdentity(subject, claims, pool)
  const clientId = readClaim(claims, 'azp')
  return clientId
    ? resolveMachineIdentity(clientId, claims, pool)
    : Promise.resolve(null)
}

/** The bearer's identity while it may still act; null once it was removed, banned or disabled, or awaits a second factor. */
export async function activeBearerIdentity(claims: JWTPayload, pool: Pool) {
  const identity = await resolveBearerIdentity(claims, pool)
  return identity && !identity.secondFactorPending ? identity : null
}

async function currentPermissions(
  bearer: string | null,
  headers: Headers,
  authInstance: { api: Pick<AuthApi, 'getSession'> },
  pool: Pool,
) {
  const holder = bearer
    ? await activeBearerIdentity(decodeJwt(bearer), pool)
    : await activeSession(headers, authInstance, { disableRefresh: true })
  return holder?.permissions ?? null
}

const SHARED_CHECK_MS = 30_000
const sharedChecks = new Map<string, Promise<Permission[] | null>>()

/**
 * What the credential behind an open socket holds now; null once it lapsed. The bearer
 * was verified at the handshake, so later checks follow the identity behind it. Sockets
 * on one credential (a session's tabs) share one lookup per window; `fresh` starts a new
 * one, as after a revocation.
 */
export function livePermissions(
  headers: Headers,
  authInstance: { api: Pick<AuthApi, 'getSession'> },
  pool: Pool,
  fresh = false,
) {
  const bearer = extractBearerToken(headers)
  const credential = bearer
    ? `bearer:${bearer}`
    : `cookie:${headers.get('cookie') ?? ''}`
  const shared = fresh ? undefined : sharedChecks.get(credential)
  if (shared) return shared
  const check = currentPermissions(bearer, headers, authInstance, pool)
  const forget = () => {
    if (sharedChecks.get(credential) === check) sharedChecks.delete(credential)
  }
  sharedChecks.set(credential, check)
  check.catch(forget)
  setTimeout(forget, SHARED_CHECK_MS).unref()
  return check
}

export async function bearerPgSettings(
  headers: Headers,
  authInstance: { api: Pick<AuthApi, 'getJwks'> },
  base: BasePgSettings,
  pool: Pool,
) {
  const claims = await verifiedBearerClaims(headers, authInstance)
  if (!claims) return null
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
    'jwt.claims.credential_kind': 'bearer' as const,
    ...(identity.clientId ? { 'jwt.claims.client_id': identity.clientId } : {}),
    'jwt.claims.email': identity.email,
    'jwt.claims.name': identity.name,
    'jwt.claims.role': identity.role,
    'jwt.claims.permissions': identity.permissions.join(' '),
    'jwt.claims.grantable_scopes': scopesForPermissions(
      identity.grantable,
    ).join(' '),
  }
}

export function anonPgSettings(base?: BasePgSettings) {
  return { ...base, role: config.DB_ROLE_ANON }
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
