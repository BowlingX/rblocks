import type { Decorator } from '@storybook/react-vite'

import { HttpResponse, type RequestHandler, http } from 'msw'
import { userEvent, within } from 'storybook/test'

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
  theme?: string | null
  colorScheme?: string | null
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

function storyAccount(providerId: string, accountId = `${providerId}-1`) {
  return {
    id: `acc-${providerId}`,
    providerId,
    accountId,
    createdAt: NOW,
    updatedAt: NOW,
    scopes: [],
  }
}

type GetResolver = Parameters<typeof http.get>[1]

export const listAccountsHandler = (resolver: GetResolver) =>
  http.get('*/api/auth/list-accounts', resolver)

function linkedAccountsHandlers(
  withPassword: boolean,
  linked: readonly string[],
) {
  const accounts = linked.map((providerId) => storyAccount(providerId))
  if (withPassword) accounts.push(storyAccount('credential', 'user-admin'))
  return [
    listAccountsHandler(() => HttpResponse.json(accounts)),
    http.get('*/api/auth/passkey/list-user-passkeys', () =>
      HttpResponse.json([]),
    ),
  ]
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

export interface AccountSetup {
  password?: boolean
  linked?: readonly string[]
  passwordSignInEnabled?: boolean
}

/** A story `beforeEach` serving the signed-in admin's session, login options and account lists, with overrides first. */
export function serveAccountSetup(
  {
    password = false,
    linked = ['google'],
    passwordSignInEnabled = true,
  }: AccountSetup = {},
  ...overrides: RequestHandler[]
) {
  return ({
    msw,
  }: {
    msw: { use: (...handlers: RequestHandler[]) => void }
  }) => {
    msw.use(
      ...overrides,
      sessionHandler(ADMIN_SESSION),
      loginOptionsHandler({ passwordSignInEnabled }),
      ...linkedAccountsHandlers(password, linked),
    )
  }
}

type PostResolver = Parameters<typeof http.post>[1]

export const reauthenticateHandler = (resolver: PostResolver) =>
  http.post('*/api/auth/reauthenticate', resolver)

export const ssoStartHandler = (resolver: PostResolver) =>
  http.post('*/api/auth/sign-in/sso', resolver)

export function findReauthDialog() {
  return within(document.body).findByRole('dialog', {
    name: 'Confirm it’s you',
  })
}

/** Types a password into the re-auth dialog and confirms it. */
export async function confirmReauthPassword() {
  const dialog = await findReauthDialog()
  const reauth = within(dialog)
  await userEvent.type(await reauth.findByLabelText(/password/iu), 'secret')
  await userEvent.click(reauth.getByRole('button', { name: 'Confirm' }))
  return dialog
}

/** Picks the provider in the re-auth dialog. */
export async function continueReauthWith(provider: string) {
  const dialog = await findReauthDialog()
  await userEvent.click(
    await within(dialog).findByRole('button', {
      name: `Continue with ${provider}`,
    }),
  )
  return dialog
}
