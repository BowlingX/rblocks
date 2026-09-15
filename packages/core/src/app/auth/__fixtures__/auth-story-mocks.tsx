import type { Decorator } from '@storybook/react-vite'

import { HttpResponse, http } from 'msw'

import type { Permission } from '#gql/graphql.js'

import { AuthClientProvider } from '#app/auth/client.jsx'
import { mockPublicLoginOptionsQueryBlocks } from '#cms/static/__mocks__/msw.js'

export interface StorySessionUser {
  id: string
  email: string
  name: string
  role?: string
  emailVerified?: boolean
  image?: string | null
  twoFactorEnabled?: boolean
}

export interface StorySession {
  user: StorySessionUser
  permissions?: Permission[]
  secondFactorEnforced?: boolean
}

const NOW = '2026-06-01T10:00:00.000Z'

/** The `/api/auth/get-session` answer for a signed-in story. */
export function sessionHandler(session: StorySession | null) {
  return http.get('*/api/auth/get-session', () =>
    HttpResponse.json(
      session
        ? {
            session: {
              id: 'session-1',
              userId: session.user.id,
              token: 'story-token',
              createdAt: NOW,
              updatedAt: NOW,
              expiresAt: '2099-01-01T00:00:00.000Z',
            },
            user: {
              emailVerified: true,
              createdAt: NOW,
              updatedAt: NOW,
              ...session.user,
            },
            permissions: session.permissions ?? [],
            secondFactorEnforced: session.secondFactorEnforced ?? false,
          }
        : null,
    ),
  )
}

/** Mounts the auth client against the story's msw-mocked `/api/auth`. */
export const withAuthClient: Decorator = (Story) => (
  <AuthClientProvider baseURL={`${window.location.origin}/api/auth`}>
    <Story />
  </AuthClientProvider>
)

export const ADMIN_SESSION: StorySession = {
  user: {
    id: 'user-admin',
    email: 'admin@example.com',
    name: 'Ada Admin',
    role: 'admin',
  },
  permissions: [
    'content_read',
    'content_write',
    'asset_read',
    'asset_write',
    'user_manage',
    'audit_read',
  ],
}

/** Two enabled identity providers, as the public login options report them. */
export const SAMPLE_PUBLIC_PROVIDERS = [
  { providerId: 'google', displayName: 'Google' },
  { providerId: 'okta', displayName: 'Okta' },
] as const

export interface LoginOptions {
  passwordSignInEnabled?: boolean
  passkeySignInEnabled?: boolean
  providers?: readonly { providerId: string; displayName: string }[]
}

/** Answers the anonymous login-options query the login and settings screens read. */
export function loginOptionsHandler({
  passwordSignInEnabled = true,
  passkeySignInEnabled = true,
  providers = SAMPLE_PUBLIC_PROVIDERS,
}: LoginOptions = {}) {
  return mockPublicLoginOptionsQueryBlocks(() =>
    HttpResponse.json({
      data: {
        loginOptions: {
          __typename: 'LoginOption' as const,
          passwordSignInEnabled,
          passkeySignInEnabled,
        },
        publicIdentityProviders: {
          __typename: 'PublicIdentityProviderConnection' as const,
          nodes: providers.map((provider) => ({
            __typename: 'PublicIdentityProvider' as const,
            ...provider,
          })),
        },
      },
    }),
  )
}
