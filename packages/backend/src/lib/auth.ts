import type { BetterAuthRateLimitStorage } from '@better-auth/core'
import type { ClientMetadataResourceFetch } from '@better-auth/oauth-provider'
import type { Pool } from 'pg'

import { fetchClientMetadataResource } from '@better-auth/cimd/node'
import { logger } from '@rblocks/core/logger'
import {
  betterAuth,
  type BetterAuthOptions,
  type BetterAuthPlugin,
} from 'better-auth'

import { config } from '../config.js'
import {
  sendChangeEmailConfirmation,
  sendResetPassword,
  sendVerificationEmail,
} from './auth-emails.js'
import { sessionAdditionalFields, userAdditionalFields } from './auth-fields.js'
import {
  createAfterHook,
  createBeforeHook,
  createDatabaseHooks,
} from './auth-hooks.js'
import { createAuthPlugins } from './auth-plugins.js'
import { FORWARDED_FOR_HEADER } from './client-ip.js'

const COOKIE_PREFIX = 'rblocks'
export const SESSION_TOKEN_COOKIE = `${COOKIE_PREFIX}.session_token`

export interface CreateAuthOverrides<T extends BetterAuthPlugin[]> {
  plugins?: T
  /** Replaces the CIMD network transport, which reaches attacker-named hosts. */
  clientMetadataFetch?: ClientMetadataResourceFetch
  /** Shares the rate limit counters between backend instances. */
  rateLimitStorage?: BetterAuthRateLimitStorage
}

const authLogger = {
  level: 'debug',
  log: (level, message, ...details: unknown[]) => {
    logger[level](
      {
        component: 'auth',
        err: details.find((item) => item instanceof Error),
        details: details.filter((item) => !(item instanceof Error)),
      },
      message,
    )
  },
} satisfies BetterAuthOptions['logger']

const requestOptions = {
  trustedProxyHeaders: config.TRUSTED_PROXY_HEADERS,
  cookiePrefix: COOKIE_PREFIX,
  defaultCookieAttributes: {
    path: '/api',
    sameSite: 'lax',
  },
  ipAddress: {
    ipAddressHeaders: [
      ...new Set([...config.CLIENT_IP_HEADERS, FORWARDED_FOR_HEADER]),
    ],
    trustedProxies: config.TRUSTED_PROXIES as string[],
  },
} satisfies BetterAuthOptions['advanced']

export function createAuth<const T extends BetterAuthPlugin[]>(
  pool: Pool,
  overrides?: CreateAuthOverrides<T>,
) {
  const clientMetadataFetch =
    overrides?.clientMetadataFetch ?? fetchClientMetadataResource
  return betterAuth({
    appName: config.APP_NAME,
    telemetry: { enabled: false },
    logger: authLogger,
    basePath: '/api/auth',
    baseURL: {
      allowedHosts: config.ALLOWED_HOSTS as string[],
      fallback: config.AUTH_AUDIENCE,
    },
    database: pool,
    session: {
      freshAge: config.SESSION_FRESH_AGE,
      updateAge: config.SESSION_UPDATE_AGE,
      additionalFields: sessionAdditionalFields,
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword,
      onPasswordReset: async ({ user }) => {
        await pool.query('select app_private.revoke_user_access($1)', [user.id])
      },
    },
    user: {
      additionalFields: userAdditionalFields,
      changeEmail: {
        enabled: true,
        sendChangeEmailConfirmation,
      },
    },
    emailVerification: {
      sendVerificationEmail,
    },
    trustedOrigins: config.TRUSTED_ORIGINS as string[],
    rateLimit: {
      enabled: config.AUTH_RATE_LIMIT,
      customStorage: overrides?.rateLimitStorage,
    },
    hooks: { before: createBeforeHook(pool), after: createAfterHook(pool) },
    databaseHooks: createDatabaseHooks(pool),
    advanced: requestOptions,
    plugins: [
      ...createAuthPlugins(pool, clientMetadataFetch),
      ...(overrides?.plugins ?? []),
    ] as const,
  })
}

export type Auth = ReturnType<typeof createAuth>
export type AuthApi = Auth['api']

type AuthContext = Awaited<Auth['$context']>

/** The slice of the auth instance that request handlers and GraphQL plugins need. */
export interface AppAuthInstance {
  api: Pick<AuthApi, 'getSession' | 'getJwks' | 'createUser'>
  $context: Promise<Pick<AuthContext, 'internalAdapter'>>
}
