import type { GenericEndpointContext } from '@better-auth/core'
import type { BetterAuthOptions } from 'better-auth'
import type { Pool } from 'pg'

import { BASE_ERROR_CODES } from '@better-auth/core/error'
import {
  AUTH_ACTION_PARAM,
  MAX_DISPLAY_NAME_LENGTH,
  NATIVE_HANDOFF_MINT_PATH,
  NATIVE_HANDOFF_REDEEM_PATH,
  ProfileUpdateError,
  SSO_ERROR,
  SsoSignInError,
} from '@rblocks/core/auth-actions'
import { PREVIEW_TOKEN_PATH } from '@rblocks/core/preview'
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from 'better-auth/api'
import { decodeJwt } from 'jose'

import { config } from '../config.js'
import { readAuthSettings } from './auth-settings.js'
import {
  AUTHORIZE_PATH,
  claimedClientId,
  narrowedRegistrationScope,
  narrowedScope,
  REGISTER_PATH,
  TOKEN_PATH,
  type TokenRequestBody,
} from './oauth-clients/narrow-scope.js'
import { SET_PASSWORD_PATH } from './set-password.js'
import { findInvitee, findLiveResetToken } from './users/invite-passkey.js'

const PASSWORD_SIGN_IN_DISABLED = 'PASSWORD_SIGN_IN_DISABLED'
const PASSKEY_SIGN_IN_DISABLED = 'PASSKEY_SIGN_IN_DISABLED'
const LAST_SIGN_IN_METHOD = 'LAST_SIGN_IN_METHOD'
const PASSKEY_REQUIRED = 'PASSKEY_REQUIRED'
const HANDED_OFF_SESSION = 'HANDED_OFF_SESSION'

const PASSWORD_SIGN_IN_PATH = '/sign-in/email'
const CHANGE_PASSWORD_PATH = '/change-password'

const PASSWORD_PATHS = new Set([
  PASSWORD_SIGN_IN_PATH,
  '/sign-up/email',
  '/request-password-reset',
  '/reset-password',
  '/reset-password/:token',
  CHANGE_PASSWORD_PATH,
  SET_PASSWORD_PATH,
])

const PASSKEY_REGISTRATION_PATHS = new Set([
  '/passkey/generate-register-options',
  '/passkey/verify-registration',
])

/** Registration and authentication; listing and deleting passkeys stay available. */
const PASSKEY_PATHS = PASSKEY_REGISTRATION_PATHS.union(
  new Set([
    '/passkey/generate-authenticate-options',
    '/passkey/verify-authentication',
  ]),
)

const TWO_FACTOR_PATH_PREFIX = '/two-factor/'

/**
 * Sign-in-time routes, which prove identity themselves. Everything else under the
 * prefix is a management route that `allowPasswordless` opens up, so this is a deny
 * list: a route better-auth adds later is gated by default rather than silently
 * reachable on a stale session.
 */
const TWO_FACTOR_SIGN_IN_PATHS = new Set([
  '/two-factor/send-otp',
  '/two-factor/verify-otp',
  '/two-factor/verify-totp',
  '/two-factor/verify-backup-code',
])

function managesTwoFactor(path: string) {
  return (
    path.startsWith(TWO_FACTOR_PATH_PREFIX) &&
    !TWO_FACTOR_SIGN_IN_PATHS.has(path)
  )
}

const SSO_SIGN_IN_PATH = '/sign-in/sso'
const RESET_LINK_PATH = '/reset-password/:token'
const SSO_PATH_PREFIX = '/sso/'
const SSO_PUBLIC_PATH_PREFIX = '/sso/callback/'
const ADMIN_PATH_PREFIX = '/admin/'

/** A mailed reset link lands on the login page with the reason instead of a JSON error. */
function passwordSignInDisabledRedirect() {
  const target = new URL(config.APP_URL)
  target.searchParams.set(AUTH_ACTION_PARAM, SSO_ERROR)
  target.searchParams.set('error', SsoSignInError.PasswordSignInDisabled)
  return new APIError('FOUND', undefined, { Location: target.toString() })
}

async function assertPasswordSignInEnabled(
  pool: Pool,
  ctx: GenericEndpointContext,
) {
  const { passwordSignInEnabled } = await readAuthSettings(pool)
  if (passwordSignInEnabled) return
  // Dead links keep better-auth's INVALID_TOKEN redirect; invitations offer passkeys and providers.
  if (ctx.path === RESET_LINK_PATH) {
    const token = ctx.params?.['token']
    const resetToken = await findLiveResetToken(ctx.context, token)
    const invitee =
      resetToken && (await findInvitee(ctx.context, resetToken.value))
    if (resetToken && !invitee) throw passwordSignInDisabledRedirect()
    return
  }
  throw new APIError('FORBIDDEN', {
    code: PASSWORD_SIGN_IN_DISABLED,
    message:
      'Password sign-in is switched off. Use an identity provider or a passkey.',
  })
}

async function assertPasskeySignInEnabled(pool: Pool) {
  const { passkeySignInEnabled } = await readAuthSettings(pool)
  if (passkeySignInEnabled) return
  throw new APIError('FORBIDDEN', {
    code: PASSKEY_SIGN_IN_DISABLED,
    message: 'Passkey sign-in is switched off.',
  })
}

/**
 * Stands in for the password these routes would otherwise demand. The predicate
 * mirrors better-auth's `shouldRequirePassword`, because once that returns false
 * the handler ignores `ctx.body.password` entirely and keying off the body would
 * let a passwordless caller skip both checks by sending one.
 */
async function assertFreshWhenPasswordless(ctx: GenericEndpointContext) {
  const session = await getSessionFromCtx(ctx)
  if (!session?.session) return
  const credential = await ctx.context.internalAdapter.findCredentialAccount(
    session.user.id,
  )
  if (credential?.password) return
  assertSessionFresh(ctx, session.session)
}

/** Passkey registration also accepts an invitation instead of a session, so a signed-in caller keeps needing a fresh one. */
async function assertFreshWhenSignedIn(ctx: GenericEndpointContext) {
  const session = await getSessionFromCtx(ctx)
  if (session?.session) assertSessionFresh(ctx, session.session)
}

/** Sessions created at or before this moment are no longer fresh; null while freshness is off. */
function freshSince(ctx: GenericEndpointContext) {
  const { freshAge } = ctx.context.sessionConfig
  return freshAge === 0 ? null : Date.now() - freshAge * 1000
}

function assertSessionFresh(
  ctx: GenericEndpointContext,
  session: { createdAt: Date | string },
) {
  const since = freshSince(ctx)
  if (since !== null && new Date(session.createdAt).getTime() <= since) {
    throw APIError.from('FORBIDDEN', BASE_ERROR_CODES.SESSION_NOT_FRESH)
  }
}

async function assertSsoSignInAllowed(pool: Pool, body: unknown) {
  const providerId =
    body && typeof body === 'object' && 'providerId' in body
      ? body.providerId
      : undefined
  if (typeof providerId !== 'string' || !providerId) {
    throw new APIError('BAD_REQUEST', {
      code: 'PROVIDER_ID_REQUIRED',
      message: 'Choose an identity provider to sign in with.',
    })
  }
  const { rows } = await pool.query<{ enabled: boolean }>(
    `select enabled from app_auth."ssoProvider" where "providerId" = $1`,
    [providerId],
  )
  if (!rows[0]?.enabled) {
    throw new APIError('FORBIDDEN', {
      code: SsoSignInError.ProviderDisabled,
      message: 'This sign-in method is not available.',
    })
  }
}

const CONSENT_PATHS = new Set([
  '/oauth2/get-consent',
  '/oauth2/get-consents',
  '/oauth2/update-consent',
  '/oauth2/delete-consent',
])

/**
 * Plugin routes the app never exposes over HTTP: the SSO plugin's per-user
 * provider CRUD and SAML, the admin plugin's user endpoints (all user
 * administration runs through the audited GraphQL mutations) and the consent
 * endpoints (authorized apps are listed and revoked through GraphQL, which
 * also ends the grant's tokens). Server-side `auth.api` calls carry no request
 * and stay allowed.
 */
function isHiddenRoute(path: string, overHttp: boolean) {
  if (path.startsWith(SSO_PATH_PREFIX)) {
    return !path.startsWith(SSO_PUBLIC_PATH_PREFIX)
  }
  return (
    overHttp && (path.startsWith(ADMIN_PATH_PREFIX) || CONSENT_PATHS.has(path))
  )
}

const UNLINK_ACCOUNT_PATH = '/unlink-account'
const DELETE_PASSKEY_PATH = '/passkey/delete-passkey'

/** What a request removes, as the account and passkey arguments of `keeps_sign_in_method`, and how it is refused. */
function removedSignInMethod(ctx: GenericEndpointContext) {
  const body: Record<string, unknown> = ctx.body ?? {}
  const { accountId, id: passkeyId } = body
  if (ctx.path === UNLINK_ACCOUNT_PATH && typeof accountId === 'string') {
    return {
      removed: [accountId, null],
      refusal: () =>
        APIError.from(
          'BAD_REQUEST',
          BASE_ERROR_CODES.FAILED_TO_UNLINK_LAST_ACCOUNT,
        ),
    }
  }
  if (ctx.path === DELETE_PASSKEY_PATH && typeof passkeyId === 'string') {
    return {
      removed: [null, passkeyId],
      refusal: () =>
        new APIError('BAD_REQUEST', {
          code: LAST_SIGN_IN_METHOD,
          message: 'This passkey is your last way to sign in.',
        }),
    }
  }
  return null
}

/** better-auth refuses neither removing a passkey that is the last way in, nor unlinking an account other than the very last row, which a disabled provider's account can still be. */
async function assertKeepsSignInMethod(
  pool: Pool,
  ctx: GenericEndpointContext,
) {
  const removal = removedSignInMethod(ctx)
  if (!removal) return
  const session = await getSessionFromCtx(ctx)
  if (!session?.session) return
  const { rows } = await pool.query<{ keeps: boolean }>(
    'select app_private.keeps_sign_in_method($1, $2, $3) as keeps',
    [session.user.id, ...removal.removed],
  )
  if (!rows[0]?.keeps) throw removal.refusal()
}

/**
 * What a session handed off from an application's grant may reach. It stands in for
 * the app's token, which reaches no account route, so this is an allow list. A preview
 * token holds no more than the grant's scopes.
 */
const HANDED_OFF_SESSION_PATHS = new Set([
  '/get-session',
  '/sign-out',
  '/token',
  PREVIEW_TOKEN_PATH,
  NATIVE_HANDOFF_MINT_PATH,
  NATIVE_HANDOFF_REDEEM_PATH,
])

async function assertNotHandedOff(ctx: GenericEndpointContext) {
  if (!ctx.request || HANDED_OFF_SESSION_PATHS.has(ctx.path)) return
  const session = await getSessionFromCtx(ctx)
  if (!session?.session['grantClientId']) return
  throw new APIError('FORBIDDEN', {
    code: HANDED_OFF_SESSION,
    message: 'A session handed off from an app cannot do this.',
  })
}

async function assertRouteAllowed(pool: Pool, ctx: GenericEndpointContext) {
  const path = ctx.path
  await assertNotHandedOff(ctx)
  await assertKeepsSignInMethod(pool, ctx)
  if (PASSWORD_PATHS.has(path)) {
    await assertPasswordSignInEnabled(pool, ctx)
  }
  if (PASSKEY_PATHS.has(path)) await assertPasskeySignInEnabled(pool)
  if (PASSKEY_REGISTRATION_PATHS.has(path)) await assertFreshWhenSignedIn(ctx)
  if (path === SSO_SIGN_IN_PATH) await assertSsoSignInAllowed(pool, ctx.body)
  if (managesTwoFactor(path)) await assertFreshWhenPasswordless(ctx)
  if (isHiddenRoute(path, Boolean(ctx.request))) {
    throw new APIError('NOT_FOUND')
  }
}

async function narrowTokenRequest(ctx: GenericEndpointContext, pool: Pool) {
  const body: TokenRequestBody = ctx.body ?? {}
  if (body.grant_type !== 'client_credentials') return
  const clientId = claimedClientId(body, ctx.headers?.get('authorization'))
  const scope = await narrowedScope(
    pool,
    'client_credentials',
    clientId,
    body.scope,
  )
  return scope ? { context: { body: { ...body, scope } } } : undefined
}

async function narrowAuthorizeRequest(ctx: GenericEndpointContext, pool: Pool) {
  const query: Record<string, unknown> = ctx.query ?? {}
  const clientId =
    typeof query['client_id'] === 'string' ? query['client_id'] : null
  const scope = await narrowedScope(
    pool,
    'authorization_code',
    clientId,
    query['scope'],
  )
  return scope ? { context: { query: { ...query, scope } } } : undefined
}

function narrowRegisterRequest(ctx: GenericEndpointContext) {
  const body: Record<string, unknown> = ctx.body ?? {}
  const scope = narrowedRegistrationScope(body['scope'])
  return scope ? { context: { body: { ...body, scope } } } : undefined
}

const UPDATE_USER_PATH = '/update-user'

function narrowUpdateUserRequest(ctx: GenericEndpointContext): undefined {
  if (ctx.body && 'image' in ctx.body) {
    throw new APIError('BAD_REQUEST', {
      code: ProfileUpdateError.ImageReadOnly,
      message: 'The profile picture is set by uploading one.',
    })
  }
}

/** A trimmed display name within the shared length limit. */
function displayName(name: unknown) {
  const trimmed = typeof name === 'string' ? name.trim() : ''
  if (!trimmed || trimmed.length > MAX_DISPLAY_NAME_LENGTH) {
    throw new APIError('BAD_REQUEST', {
      code: ProfileUpdateError.NameLength,
      message: `A name needs between 1 and ${MAX_DISPLAY_NAME_LENGTH} characters.`,
    })
  }
  return trimmed
}

/** Trims and checks the display name a user write carries, wherever the write comes from. */
function withDisplayName<T extends Record<string, unknown>>(user: T) {
  return Promise.resolve(
    user['name'] === undefined
      ? undefined
      : { data: { ...user, name: displayName(user['name']) } },
  )
}

type NarrowedRequest = { context: Record<string, unknown> } | undefined

type NarrowRequest = (
  ctx: GenericEndpointContext,
  pool: Pool,
) => NarrowedRequest | Promise<NarrowedRequest>

const NARROW_REQUEST: Record<string, NarrowRequest | undefined> = {
  [TOKEN_PATH]: narrowTokenRequest,
  [AUTHORIZE_PATH]: narrowAuthorizeRequest,
  [REGISTER_PATH]: narrowRegisterRequest,
  [UPDATE_USER_PATH]: narrowUpdateUserRequest,
}

export function createBeforeHook(pool: Pool) {
  return createAuthMiddleware(async (ctx) => {
    await assertRouteAllowed(pool, ctx)
    return NARROW_REQUEST[ctx.path]?.(ctx, pool)
  })
}

/**
 * A sign-in that replaces the browser's session ends the old one, which nothing can
 * present again; unless the new one was handed off from it, and would end with it.
 * A password change starts a new session only when it signs out everything else, which
 * then includes the applications the user signed in to.
 */
export function createAfterHook(pool: Pool) {
  return createAuthMiddleware(async (ctx) => {
    const replacement = ctx.context.newSession
    if (!replacement) return
    const previousToken = await ctx.getSignedCookie(
      ctx.context.authCookies.sessionToken.name,
      ctx.context.secret,
    )
    if (!previousToken || previousToken === replacement.session.token) return
    if (ctx.path === CHANGE_PASSWORD_PATH) {
      await pool.query('select app_private.revoke_user_grants($1)', [
        replacement.user.id,
      ])
    }
    const previous =
      await ctx.context.internalAdapter.findSession(previousToken)
    if (previous?.session.userId !== replacement.user.id) return
    if (replacement.session['grantSessionId'] === previous.session.id) return
    await ctx.context.internalAdapter.deleteSession(previousToken)
  })
}

const CREDENTIAL_PROVIDER = 'credential'

/** The signed-in user must be the one the identity resolves to; never a silent account switch. */
async function assertSameUser(ctx: GenericEndpointContext, userId: string) {
  const current = await getSessionFromCtx(ctx)
  if (!current || current.user.id === userId) return
  throw new APIError('FORBIDDEN', {
    code: SsoSignInError.IdentityMismatch,
    message:
      'This identity belongs to a different account than the one you are signed in with.',
  })
}

/**
 * A provider that signs in silently from its own session proves no recent authentication,
 * so the session starts stale unless the ID token's `auth_time` falls within `freshAge`.
 */
async function providerAuthenticatedAt(
  ctx: GenericEndpointContext,
  userId: string,
) {
  const since = freshSince(ctx)
  if (since === null) return null
  const accounts = await ctx.context.internalAdapter.findAccounts(userId)
  const idToken = accounts.find(
    (account) => account.providerId === ctx.params?.['providerId'],
  )?.idToken
  const authTime = idToken ? decodeJwt(idToken)['auth_time'] : undefined
  if (typeof authTime !== 'number') return new Date(since)
  return authTime * 1000 <= since ? new Date(authTime * 1000) : null
}

/** Refuses a session for a password alone once the user has to prove a second factor and a passkey is the only one they have. */
async function assertPasswordSuffices(pool: Pool, userId: string) {
  const { rows } = await pool.query<{ needs_passkey: boolean }>(
    'select app_private.password_needs_passkey($1) as needs_passkey',
    [userId],
  )
  if (!rows[0]?.needs_passkey) return
  throw new APIError('FORBIDDEN', {
    code: PASSKEY_REQUIRED,
    message: 'A password alone is not enough. Sign in with your passkey.',
  })
}

export function createDatabaseHooks(
  pool: Pool,
): BetterAuthOptions['databaseHooks'] {
  return {
    user: {
      create: { before: withDisplayName },
      update: { before: withDisplayName },
    },
    session: {
      create: {
        before: async (session, ctx) => {
          if (ctx?.path === PASSWORD_SIGN_IN_PATH) {
            await assertPasswordSuffices(pool, session.userId)
          }
          if (!ctx?.path?.startsWith(SSO_PUBLIC_PATH_PREFIX)) return
          await assertSameUser(ctx, session.userId)
          const createdAt = await providerAuthenticatedAt(ctx, session.userId)
          return createdAt ? { data: { createdAt } } : undefined
        },
      },
    },
    account: {
      create: {
        before: async (account, ctx) => {
          if (account.providerId === CREDENTIAL_PROVIDER || !ctx) return
          await assertSameUser(ctx, account.userId)
        },
        after: async (account, ctx) => {
          if (account.providerId !== CREDENTIAL_PROVIDER || !ctx) return
          await ctx.context.internalAdapter.updateUser(account.userId, {
            emailVerified: true,
          })
        },
      },
    },
  }
}
