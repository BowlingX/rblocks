import type { ClientMetadataResourceFetch } from '@better-auth/oauth-provider'
import type { Pool } from 'pg'

import { cimd } from '@better-auth/cimd'
import { oauthProvider } from '@better-auth/oauth-provider'
import { passkey } from '@better-auth/passkey'
import { betterAuth, type BetterAuthPlugin } from 'better-auth'
import {
  admin as adminPlugin,
  customSession,
  jwt,
  openAPI,
  twoFactor,
} from 'better-auth/plugins'

import { config } from '../config.js'
import {
  EMAIL_CHANGE_COMPLETED,
  EMAIL_CHANGE_CONFIRMED,
  PASSWORD_RESET,
  withAuthAction,
} from '../emails/auth-action.js'
import { enqueueSendEmail } from '../emails/enqueue.js'
import { authPool } from '../pg/pool.js'
import { type AppUser, userAdditionalFields } from './auth-fields.js'
import { createBeforeHook, createDatabaseHooks } from './auth-hooks.js'
import { secondFactorState } from './auth-settings.js'
import { fetchClientMetadataResource } from './cimd-fetch.js'
import { FORWARDED_FOR_HEADER } from './client-ip.js'
import {
  OAUTH_RESOURCE_IDENTIFIERS,
  OAUTH_RESOURCES,
} from './oauth-resources.js'
import {
  CLIENT_REGISTRATION_ALLOWED_SCOPES,
  CLIENT_REGISTRATION_DEFAULT_SCOPES,
  OAUTH_PROVIDER_SCOPES,
} from './oauth-scopes.js'
import {
  ac,
  appPermissionsForRole,
  DEFAULT_ROLE,
  roles,
} from './permissions.js'
import { reauthenticate } from './reauthenticate.js'
import { setPassword } from './set-password.js'
import { createSsoPlugin } from './sso/plugin.js'

export {
  ASSET_READ_SCOPE,
  ASSET_WRITE_SCOPE,
  CLIENT_REGISTRATION_ALLOWED_SCOPES,
  CLIENT_REGISTRATION_DEFAULT_SCOPES,
  CONTENT_READ_PUBLISHED_SCOPE,
  CONTENT_READ_SCOPE,
  CONTENT_WRITE_SCOPE,
  MACHINE_CLIENT_SCOPES,
  MACHINE_PERMISSIONS,
  MACHINE_SCOPES,
  OAUTH_PROVIDER_SCOPES,
  OAUTH_SCOPES,
  OFFLINE_ACCESS_SCOPE,
  PUBLISH_READ_SCOPE,
  USER_GRANTABLE_SCOPES,
  USER_MANAGE_SCOPE,
} from './oauth-scopes.js'

function canManageUsers(role: unknown) {
  return appPermissionsForRole(
    typeof role === 'string' ? role : DEFAULT_ROLE,
  ).includes('user_manage')
}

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
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        await enqueueSendEmail({
          to: user.email,
          userId: user.id,
          template: 'resetPassword',
          props: {
            userName: user.name,
            url: withAuthAction(url, PASSWORD_RESET),
          },
        })
      },
    },
    user: {
      additionalFields: userAdditionalFields,
      changeEmail: {
        enabled: true,
        sendChangeEmailConfirmation: async ({ user, newEmail, url }) => {
          await enqueueSendEmail({
            to: user.email,
            userId: user.id,
            template: 'changeEmailConfirmation',
            props: {
              userName: user.name,
              newEmail,
              url: withAuthAction(url, EMAIL_CHANGE_CONFIRMED),
            },
          })
        },
      },
    },
    emailVerification: {
      sendVerificationEmail: async ({ user, url }) => {
        await enqueueSendEmail({
          to: user.email,
          userId: user.id,
          template: 'verifyEmail',
          props: {
            userName: user.name,
            url: withAuthAction(url, EMAIL_CHANGE_COMPLETED),
          },
        })
      },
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
      openAPI(),
      twoFactor({ allowPasswordless: true }),
      reauthenticate(),
      setPassword(),
      passkey({
        rpID: config.PASSKEY_RP_ID,
        origin: (config.PASSKEY_ORIGINS as string[] | undefined) ?? null,
      }),
      adminPlugin({
        ac,
        roles,
        defaultRole: DEFAULT_ROLE,
      }),
      jwt({
        jwt: {
          issuer: config.AUTH_ISSUER,
          audience: config.AUTH_AUDIENCE,
        },
        disableSettingJwtHeader: true,
      }),
      oauthProvider({
        // The signed authorization query is appended as a real query string;
        // `AuthRedirectGate` in the app bridges it to the SPA's hash route.
        loginPage: config.APP_URL,
        consentPage: config.APP_URL,
        scopes: OAUTH_PROVIDER_SCOPES,
        resources: OAUTH_RESOURCES,
        // Config owns these rows; a hand-edited one needs a restart.
        cachedResources: new Set(OAUTH_RESOURCE_IDENTIFIERS),
        clientRegistrationDefaultResources: OAUTH_RESOURCE_IDENTIFIERS,
        accessTokenExpiresIn: 300,
        m2mAccessTokenExpiresIn: 300,
        // Pinned because the consent screen states this window; every refresh
        // opens a fresh one, so it bounds inactivity, not an active grant's lifetime.
        refreshTokenExpiresIn: 2_592_000,
        grantTypes: [
          'client_credentials',
          'authorization_code',
          'refresh_token',
        ],
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        // Upper bound only, intersected with the consenting user's own
        // permissions. Write is included because the MCP endpoint requires it.
        clientRegistrationDefaultScopes: CLIENT_REGISTRATION_DEFAULT_SCOPES,
        clientRegistrationAllowedScopes: CLIENT_REGISTRATION_ALLOWED_SCOPES,
        // Registration stays open for MCP; everything else is admin work.
        clientPrivileges: ({ user, action }) =>
          action === 'create' || canManageUsers(user?.['role']),
      }),
      createSsoPlugin(pool),
      ...(config.CIMD_ENABLED
        ? [
            cimd({
              fetchClientMetadataResource: clientMetadataFetch,
              metadataProfile: 'mcp-2026-07-28',
            }),
          ]
        : []),
      customSession(
        async ({ user, session }) => {
          const appUser = user as AppUser
          const { enforced, pending } = await secondFactorState(
            pool,
            appUser.id,
          )
          return {
            user: appUser,
            session,
            permissions: pending
              ? []
              : appPermissionsForRole(appUser.role ?? DEFAULT_ROLE),
            secondFactorRequired: pending,
            secondFactorEnforced: enforced,
          }
        },
        { user: { additionalFields: userAdditionalFields } },
      ),
      ...(overrides?.plugins ?? []),
    ] as const,
  })
}

export const auth = createAuth(authPool)

type AuthContext = Awaited<(typeof auth)['$context']>

/** The slice of the auth instance that request handlers and GraphQL plugins need. */
export interface AppAuthInstance {
  api: Pick<(typeof auth)['api'], 'getSession' | 'getJwks' | 'createUser'>
  $context: Promise<Pick<AuthContext, 'internalAdapter'>>
}
