import type { BetterAuthOptions } from 'better-auth'
import type { Pool } from 'pg'

import {
  AUTH_ACTION_PARAM,
  SSO_ERROR,
  SsoSignInError,
} from '@rblocks/core/auth-actions'
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from 'better-auth/api'

import { config } from '../config.js'
import { readAuthSettings } from './auth-settings.js'

const PASSWORD_SIGN_IN_DISABLED = 'PASSWORD_SIGN_IN_DISABLED'
const PASSKEY_SIGN_IN_DISABLED = 'PASSKEY_SIGN_IN_DISABLED'

const PASSWORD_PATHS = new Set([
  '/sign-in/email',
  '/sign-up/email',
  '/request-password-reset',
  '/reset-password',
  '/reset-password/:token',
  '/change-password',
])

/** Registration and authentication; listing and deleting passkeys stay available. */
const PASSKEY_PATHS = new Set([
  '/passkey/generate-register-options',
  '/passkey/verify-registration',
  '/passkey/generate-authenticate-options',
  '/passkey/verify-authentication',
])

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

async function assertPasswordSignInEnabled(pool: Pool, path: string) {
  const { passwordSignInEnabled } = await readAuthSettings(pool)
  if (passwordSignInEnabled) return
  if (path === RESET_LINK_PATH) throw passwordSignInDisabledRedirect()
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

/**
 * Plugin routes the app never exposes over HTTP: the SSO plugin's per-user
 * provider CRUD and SAML, and the admin plugin's user endpoints (all user
 * administration runs through the audited GraphQL mutations). Server-side
 * `auth.api` calls carry no request and stay allowed.
 */
function isHiddenRoute(path: string, overHttp: boolean) {
  if (path.startsWith(SSO_PATH_PREFIX)) {
    return !path.startsWith(SSO_PUBLIC_PATH_PREFIX)
  }
  return overHttp && path.startsWith(ADMIN_PATH_PREFIX)
}

export function createBeforeHook(pool: Pool) {
  return createAuthMiddleware(async (ctx) => {
    const path = ctx.path
    if (PASSWORD_PATHS.has(path)) await assertPasswordSignInEnabled(pool, path)
    if (PASSKEY_PATHS.has(path)) await assertPasskeySignInEnabled(pool)
    if (path === SSO_SIGN_IN_PATH) await assertSsoSignInAllowed(pool, ctx.body)
    if (isHiddenRoute(path, Boolean(ctx.request))) {
      throw new APIError('NOT_FOUND')
    }
  })
}

const CREDENTIAL_PROVIDER = 'credential'

export function createDatabaseHooks(): BetterAuthOptions['databaseHooks'] {
  return {
    account: {
      create: {
        before: async (account, ctx) => {
          if (account.providerId === CREDENTIAL_PROVIDER || !ctx) return
          const session = await getSessionFromCtx(ctx)
          if (session && session.user.id !== account.userId) {
            throw new APIError('FORBIDDEN', {
              code: SsoSignInError.IdentityMismatch,
              message:
                'This identity belongs to a different account than the one you are signed in with.',
            })
          }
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
