import type { ClientMetadataResourceFetch } from '@better-auth/oauth-provider'
import type { Pool } from 'pg'

import { cimd } from '@better-auth/cimd'
import { oauthProvider } from '@better-auth/oauth-provider'
import { passkey } from '@better-auth/passkey'
import {
  admin as adminPlugin,
  customSession,
  jwt,
  openAPI,
  twoFactor,
} from 'better-auth/plugins'

import { config } from '../config.js'
import {
  type AppUser,
  sessionAdditionalFields,
  userAdditionalFields,
} from './auth-fields.js'
import { secondFactorState } from './auth-settings.js'
import { clientScopes } from './client-scopes.js'
import { nativeGrantClaim, nativeHandoff } from './native-handoff.js'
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
  sessionPermissions,
} from './permissions.js'
import { previewTokens } from './preview-token.js'
import { reauthenticate } from './reauthenticate.js'
import { setPassword } from './set-password.js'
import { createSsoPlugin } from './sso/plugin.js'
import { tokenExchangeExtension } from './token-exchange.js'
import { avatarUrl } from './users/avatar-url.js'
import { invitePasskeyRegistration } from './users/invite-passkey.js'

function canManageUsers(role: unknown) {
  return appPermissionsForRole(
    typeof role === 'string' ? role : DEFAULT_ROLE,
  ).includes('user_manage')
}

function oauthProviderPlugin(pool: Pool) {
  return oauthProvider({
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
    assertionMaxLifetime: 360,
    // Pinned because the consent screen states this window; every refresh
    // opens a fresh one, so it bounds inactivity, not an active grant's lifetime.
    refreshTokenExpiresIn: 2_592_000,
    // A refresh retried after a lost response gets the same tokens back.
    refreshTokenReuseInterval: 60,
    grantTypes: ['client_credentials', 'authorization_code', 'refresh_token'],
    allowDynamicClientRegistration: true,
    allowUnauthenticatedClientRegistration: true,
    // Upper bound only, intersected with the consenting user's own
    // permissions. Write is included because the MCP endpoint requires it.
    clientRegistrationDefaultScopes: CLIENT_REGISTRATION_DEFAULT_SCOPES,
    clientRegistrationAllowedScopes: CLIENT_REGISTRATION_ALLOWED_SCOPES,
    // Registration stays open for MCP; everything else is admin work.
    clientPrivileges: ({ user, action }) =>
      action === 'create' || canManageUsers(user?.['role']),
    customUserInfoClaims: ({ user, scopes, requestedClaims }) =>
      scopes.includes('profile') || requestedClaims.includes('picture')
        ? { picture: avatarUrl(user.image) ?? undefined }
        : {},
    extensions: [tokenExchangeExtension(pool), nativeGrantClaim],
  })
}

function appSessionPlugin(pool: Pool) {
  return customSession(
    async ({ user, session }) => {
      const appUser = user as AppUser
      const { enforced, pending } = await secondFactorState(pool, appUser.id)
      return {
        user: { ...appUser, image: avatarUrl(appUser.image) },
        session,
        permissions: pending
          ? []
          : sessionPermissions(
              appUser.role ?? DEFAULT_ROLE,
              session.grantScope,
            ),
        secondFactorRequired: pending,
        secondFactorEnforced: enforced,
      }
    },
    {
      user: { additionalFields: userAdditionalFields },
      session: { additionalFields: sessionAdditionalFields },
    },
  )
}

export function createAuthPlugins(
  pool: Pool,
  clientMetadataFetch: ClientMetadataResourceFetch,
) {
  const provider = oauthProviderPlugin(pool)
  return [
    openAPI(),
    twoFactor({ allowPasswordless: true }),
    reauthenticate(),
    previewTokens(pool),
    nativeHandoff(pool),
    setPassword(),
    passkey({
      rpID: config.PASSKEY_RP_ID,
      origin: (config.PASSKEY_ORIGINS as string[] | undefined) ?? null,
      registration: invitePasskeyRegistration,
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
    provider,
    clientScopes(provider.options),
    createSsoPlugin(pool),
    ...(config.CIMD_ENABLED
      ? [
          cimd({
            fetchClientMetadataResource: clientMetadataFetch,
            metadataProfile: 'mcp-2026-07-28',
          }),
        ]
      : []),
    appSessionPlugin(pool),
  ] as const
}
