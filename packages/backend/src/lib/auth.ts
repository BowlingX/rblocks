import type { Pool } from 'pg'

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
import { userAdditionalFields } from './auth-fields.js'
import { OAUTH_SCOPES } from './oauth-scopes.js'
import {
  ac,
  appPermissionsForRole,
  DEFAULT_ROLE,
  type RoleName,
  roles,
} from './permissions.js'
import { reauthenticate } from './reauthenticate.js'

export {
  CONTENT_READ_PUBLISHED_SCOPE,
  OAUTH_SCOPES,
  PUBLISH_READ_SCOPE,
} from './oauth-scopes.js'

const COOKIE_PREFIX = 'rblocks'
export const SESSION_TOKEN_COOKIE = `${COOKIE_PREFIX}.session_token`

export function createAuth<const T extends BetterAuthPlugin[]>(
  pool: Pool,
  extraPlugins?: T,
) {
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
    advanced: {
      cookiePrefix: COOKIE_PREFIX,
      defaultCookieAttributes: {
        path: '/api',
        sameSite: 'lax',
      },
    },
    plugins: [
      openAPI(),
      twoFactor(),
      reauthenticate(),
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
        loginPage: '/sign-in',
        consentPage: '/consent',
        scopes: OAUTH_SCOPES,
        validAudiences: [config.AUTH_AUDIENCE],
        accessTokenExpiresIn: 300,
        m2mAccessTokenExpiresIn: 300,
        grantTypes: ['client_credentials'],
        silenceWarnings: {
          // /.well-known/oauth-authorization-server/api/auth is set up
          oauthAuthServerConfig: true,
        },
      }),
      customSession(
        ({ user, session }) => {
          // Note: The admin plugin populates `user.role` at runtime, but it isn't part
          // of customSession's inferred user type
          const userWithRole = user as typeof user & { role?: RoleName | null }
          return Promise.resolve({
            user: userWithRole,
            session,
            permissions: appPermissionsForRole(
              userWithRole.role ?? DEFAULT_ROLE,
            ),
          })
        },
        { user: { additionalFields: userAdditionalFields } },
      ),
      ...(extraPlugins ?? []),
    ] as const,
  })
}

export const auth = createAuth(authPool)
