import type { ClientMetadataResourceFetch } from '@better-auth/oauth-provider'
import type { Pool } from 'pg'

import { betterAuth, type BetterAuthPlugin } from 'better-auth'

import { config } from '../config.js'
import {
  sendChangeEmailConfirmation,
  sendResetPassword,
  sendVerificationEmail,
} from './auth-emails.js'
import { userAdditionalFields } from './auth-fields.js'
import { createBeforeHook, createDatabaseHooks } from './auth-hooks.js'
import { createAuthPlugins } from './auth-plugins.js'
import { fetchClientMetadataResource } from './cimd-fetch.js'
import { FORWARDED_FOR_HEADER } from './client-ip.js'

export {
  ASSET_READ_SCOPE,
  ASSET_WRITE_SCOPE,
  CLIENT_REGISTRATION_ALLOWED_SCOPES,
  CLIENT_REGISTRATION_DEFAULT_SCOPES,
  CONTENT_READ_PUBLISHED_SCOPE,
  CONTENT_READ_SCOPE,
  CONTENT_WRITE_SCOPE,
  MACHINE_CLIENT_SCOPES,
  OAUTH_PROVIDER_SCOPES,
  OAUTH_SCOPES,
  OFFLINE_ACCESS_SCOPE,
  PUBLISH_CLIENT_SCOPES,
  PUBLISH_READ_SCOPE,
  USER_GRANTABLE_SCOPES,
  USER_MANAGE_SCOPE,
} from './oauth-scopes.js'

const COOKIE_PREFIX = 'rblocks'
export const SESSION_TOKEN_COOKIE = `${COOKIE_PREFIX}.session_token`

export interface CreateAuthOverrides<T extends BetterAuthPlugin[]> {
  plugins?: T
  /** Replaces the CIMD network transport, which reaches attacker-named hosts. */
  clientMetadataFetch?: ClientMetadataResourceFetch
}

export function createAuth<const T extends BetterAuthPlugin[]>(
  pool: Pool,
  overrides?: CreateAuthOverrides<T>,
) {
  const clientMetadataFetch =
    overrides?.clientMetadataFetch ?? fetchClientMetadataResource
  return betterAuth({
    appName: config.APP_NAME,
    basePath: '/api/auth',
    baseURL: {
      allowedHosts: config.ALLOWED_HOSTS as string[],
      fallback: config.AUTH_AUDIENCE,
    },
    database: pool,
    session: { freshAge: config.SESSION_FRESH_AGE },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword,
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
    rateLimit: { enabled: config.AUTH_RATE_LIMIT },
    hooks: { before: createBeforeHook(pool) },
    databaseHooks: createDatabaseHooks(),
    advanced: {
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
    },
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
