import type { Permission } from '@rblocks/core/cms/static'
import type { Pool } from 'pg'

import {
  INSUFFICIENT_USER_AUTHENTICATION,
  scopesForPermissions,
} from '@rblocks/core/auth-actions'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { decodeJwt } from 'jose'

import type { AuthApi } from '../lib/auth.js'
import type { AppPgSettings } from './types.js'

import { config } from '../config.js'
import { AccessTokenError } from '../lib/access-token-error.js'
import { SESSION_TOKEN_COOKIE } from '../lib/auth.js'
import { UnauthenticatedError } from '../lib/graphql-errors.js'
import { banInForce, DEFAULT_ROLE } from '../lib/permissions.js'
import {
  type AccessTokenAuth,
  type CredentialRequest,
  INVALID_BEARER_MESSAGE,
  presentedAccessToken,
  verifiedAccessClaims,
} from './access-token.js'
import {
  activeBearerIdentity,
  resolveBearerIdentity,
  SECOND_FACTOR_REQUIRED_MESSAGE,
} from './bearer-identity.js'

type BasePgSettings = AppPgSettings | null | undefined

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
) {
  const session = await activeSession(headers, authInstance)
  if (!session) return null
  const clientId = session.session.grantClientId
  return {
    role: config.DB_ROLE_USER,
    'jwt.claims.user_id': session.user.id,
    ...(clientId ? { 'jwt.claims.client_id': clientId } : {}),
    'jwt.claims.email': session.user.email,
    'jwt.claims.name': session.user.name,
    'jwt.claims.role': session.user.role ?? DEFAULT_ROLE,
    'jwt.claims.permissions': session.permissions.join(' '),
  }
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
  const bearer = presentedAccessToken(headers)?.token ?? null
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
  request: CredentialRequest,
  authInstance: AccessTokenAuth,
  pool: Pool,
) {
  const claims = await verifiedAccessClaims(request, authInstance)
  if (!claims) return null
  const identity = await resolveBearerIdentity(claims, pool)
  if (!identity) throw new AccessTokenError(INVALID_BEARER_MESSAGE)
  // Named rather than silently unprivileged, so a connector can say why it stopped.
  if (identity.secondFactorPending) {
    throw new AccessTokenError(
      SECOND_FACTOR_REQUIRED_MESSAGE,
      INSUFFICIENT_USER_AUTHENTICATION,
    )
  }

  return {
    role: config.DB_ROLE_USER,
    'jwt.claims.user_id': identity.userId,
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

function hasSessionCookie(headers: Headers) {
  const cookie = headers.get('cookie')
  return cookie !== null && SESSION_COOKIE_RE.test(cookie)
}

export type CredentialAuth = AccessTokenAuth & {
  api: Pick<AuthApi, 'getSession'>
}

async function credentialPgSettings(
  request: CredentialRequest,
  authInstance: CredentialAuth,
  pool: Pool,
) {
  const settings =
    (await bearerPgSettings(request, authInstance, pool)) ??
    (await sessionPgSettings(request.headers, authInstance))
  if (!settings && hasSessionCookie(request.headers)) {
    throw new UnauthenticatedError()
  }
  return settings
}

const resolvedRequests = new WeakMap<
  CredentialRequest,
  ReturnType<typeof credentialPgSettings>
>()

/**
 * The settings for the credential `request` presents, null for none; throws
 * `UnauthenticatedError` for one that no longer holds, such as the cookie of an ended
 * session. Resolved once per request, since its DPoP proof is single-use.
 */
export function requestPgSettings(
  request: CredentialRequest,
  authInstance: CredentialAuth,
  pool: Pool,
) {
  return getOrCreate(resolvedRequests, request, () =>
    credentialPgSettings(request, authInstance, pool),
  )
}

/** Hands the settings resolved for a request to its copy, whose DPoP proof is spent. */
export function shareRequestPgSettings(
  request: CredentialRequest,
  copy: CredentialRequest,
) {
  const settings = resolvedRequests.get(request)
  if (settings) resolvedRequests.set(copy, settings)
}
