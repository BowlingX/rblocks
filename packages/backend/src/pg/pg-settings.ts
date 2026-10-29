import type {
  AccessTokenAuthorization,
  DpopReplayReservations,
} from '@better-auth/core/oauth2'
import type { Permission } from '@rblocks/core/cms/static'
import type { JWTPayload } from 'jose'
import type { Pool } from 'pg'

import {
  createDpopReplayStore,
  enforceDpopBinding,
  isDpopBindingError,
  parseAccessTokenAuthorization,
} from '@better-auth/core/oauth2'
import { scopesForPermissions } from '@rblocks/core/auth-actions'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { verifyJwsAccessToken } from 'better-auth/oauth2'
import { decodeJwt } from 'jose'

import { resolveAllowedOrigin } from '#lib/allowed-host.js'

import type { AuthApi } from '../lib/auth.js'
import type { AppPgSettings } from './types.js'

import { config } from '../config.js'
import { AccessTokenError } from '../lib/access-token-error.js'
import { SESSION_TOKEN_COOKIE } from '../lib/auth.js'
import { UnauthenticatedError } from '../lib/graphql-errors.js'
import { banInForce, DEFAULT_ROLE } from '../lib/permissions.js'
import {
  activeBearerIdentity,
  resolveBearerIdentity,
} from './bearer-identity.js'

export const INVALID_BEARER_MESSAGE = 'Invalid or expired access token'

export const SECOND_FACTOR_REQUIRED_MESSAGE =
  'This account must enrol a second factor before its access tokens can be used'

export type BasePgSettings = AppPgSettings | null | undefined

/** The request a credential arrived on; a DPoP proof signs its method and URL. */
export interface CredentialRequest {
  headers: Headers
  method: string
  url: string
  /** The socket a WebSocket operation runs on: all its operations share one upgrade proof. */
  socket?: object
}

export interface AccessTokenAuth {
  api: Pick<AuthApi, 'getJwks'>
  $context: Promise<{ internalAdapter: DpopReplayReservations }>
}

function presentedAccessToken(headers: Headers) {
  const authorization = parseAccessTokenAuthorization(
    headers.get('authorization'),
  )
  return authorization?.scheme === 'Unknown' ? undefined : authorization
}

/** The public URL the client addressed; a request through an unlisted host, such as an internal hop, addresses `AUTH_AUDIENCE`. */
function publicUrl({ headers, url }: CredentialRequest) {
  const origin =
    resolveAllowedOrigin(headers, url) ?? new URL(config.AUTH_AUDIENCE).origin
  return `${origin}${new URL(url).pathname}`
}

async function senderBinding(
  claims: JWTPayload,
  request: CredentialRequest,
  authorization: AccessTokenAuthorization,
  authInstance: AccessTokenAuth,
) {
  const { internalAdapter } = await authInstance.$context
  await enforceDpopBinding({
    payload: claims,
    authorization,
    proofJwt: request.headers.get('dpop'),
    method: request.method,
    url: publicUrl(request),
    replayStore: createDpopReplayStore(internalAdapter),
  })
}

const socketBindings = new WeakMap<object, Promise<void>>()

function checkedBinding(...args: Parameters<typeof senderBinding>) {
  const { socket } = args[1]
  if (!socket) return senderBinding(...args)
  const check =
    socketBindings.get(socket) ??
    senderBinding(...args).catch((error: unknown) => {
      socketBindings.delete(socket)
      throw error
    })
  socketBindings.set(socket, check)
  return check
}

async function enforceSenderConstraint(
  ...args: Parameters<typeof senderBinding>
) {
  try {
    await checkedBinding(...args)
  } catch (error) {
    if (isDpopBindingError(error)) {
      throw new AccessTokenError(error.message, error.code)
    }
    throw error
  }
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
        audience: config.AUTH_AUDIENCE,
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
) {
  const session = await activeSession(headers, authInstance)
  if (!session) return null
  return {
    role: config.DB_ROLE_USER,
    'jwt.claims.user_id': session.user.id,
    'jwt.claims.email': session.user.email,
    'jwt.claims.name': session.user.name,
    'jwt.claims.role': session.user.role ?? DEFAULT_ROLE,
    'jwt.claims.permissions': session.permissions.join(' '),
  }
}

/**
 * Null when no access token is presented; throws when one is presented but fails
 * verification or its DPoP binding, so it never silently falls through to anon.
 */
export async function verifiedAccessClaims(
  request: CredentialRequest,
  authInstance: AccessTokenAuth,
) {
  const authorization = presentedAccessToken(request.headers)
  if (!authorization) return null
  const claims = await tryVerifyServiceToken(authorization.token, authInstance)
  if (!claims) throw new AccessTokenError(INVALID_BEARER_MESSAGE)
  await enforceSenderConstraint(claims, request, authorization, authInstance)
  return claims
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
      'insufficient_user_authentication',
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
