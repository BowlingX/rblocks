import { useEffect } from 'react'

import type { Decorator } from '@storybook/react-vite'
import type { RequestHandler } from 'msw'

import { HttpResponse, http } from 'msw/http'
import { userEvent, within } from 'storybook/test'

import type { Permission } from '#gql/types.js'

import { AuthClientProvider } from '#app/auth/client.jsx'
import { ReauthDialog } from '#app/auth/reauth/index.js'
// Warm up lazy chunks
import '#app/auth/reauth/reauth-methods.jsx'
import { useReauthStore } from '#app/auth/reauth/reauth-store.js'
import { SessionGate } from '#app/auth/session-gate.jsx'
import { AppSkeleton } from '#app/ui/app-skeleton'
import {
  mockAvatarUploadConfigQueryBlocks,
  mockPublicLoginOptionsQueryBlocks,
} from '#cms/static/__mocks__/msw.js'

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

interface StorySessionRecord {
  id: string
  token: string
  userId: string
  userAgent?: string
  ipAddress?: string
  updatedAt?: string
}

function storySession(fields: StorySessionRecord) {
  return {
    createdAt: NOW,
    updatedAt: NOW,
    expiresAt: '2099-01-01T00:00:00.000Z',
    ...fields,
  }
}

const CURRENT_SESSION = { id: 'session-1', token: 'story-token' }

/** The `/api/auth/get-session` answer for a signed-in story. */
export function sessionHandler(session: StorySession | null) {
  return http.get('*/api/auth/get-session', () =>
    HttpResponse.json(
      session
        ? {
            session: storySession({
              ...CURRENT_SESSION,
              userId: session.user.id,
            }),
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

/** Mounts the auth client against the story's msw-mocked `/api/auth` and, as the app does, renders the story once the first session read settles. */
export const withAuthClient: Decorator = (Story) => (
  <AuthClientProvider baseURL={`${window.location.origin}/api/auth`}>
    <SessionGate fallback={<AppSkeleton />}>
      <Story />
    </SessionGate>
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
export function loginOptionsHandler(
  {
    passwordSignInEnabled = true,
    passkeySignInEnabled = true,
    providers = SAMPLE_PUBLIC_PROVIDERS,
  }: LoginOptions = {},
  wait?: () => Promise<unknown>,
) {
  return mockPublicLoginOptionsQueryBlocks(async () => {
    await wait?.()
    return HttpResponse.json({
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
    })
  })
}

/** Holds a mocked request open until `release`. */
export function requestHold() {
  let held = Promise.resolve()
  let release = () => {}
  return {
    hold: () => {
      const gate = Promise.withResolvers<void>()
      held = gate.promise
      release = gate.resolve
      return gate.resolve
    },
    wait: () => held,
    release: () => release(),
  }
}

/** Answers the avatar upload config with uploads enabled. */
export function avatarUploadConfigHandler(wait?: () => Promise<unknown>) {
  return mockAvatarUploadConfigQueryBlocks(async () => {
    await wait?.()
    return HttpResponse.json({
      data: {
        avatarUploadConfig: {
          __typename: 'AvatarUploadConfig',
          enabled: true,
          maxBytes: '5242880',
          acceptedTypes: ['image/png', 'image/jpeg'],
        },
      },
    })
  })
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
      avatarUploadConfigHandler(),
      ...linkedAccountsHandlers(password, linked),
    )
  }
}

type PostResolver = Parameters<typeof http.post>[1]

export const reauthenticateHandler = (resolver: PostResolver) =>
  http.post('*/api/auth/reauthenticate', resolver)

export const passwordSignInHandler = (resolver: PostResolver) =>
  http.post('*/api/auth/sign-in/email', resolver)

export const ssoStartHandler = (resolver: PostResolver) =>
  http.post('*/api/auth/sign-in/sso', resolver)

export const updateUserHandler = (resolver: PostResolver) =>
  http.post('*/api/auth/update-user', resolver)

export const listSessionsHandler = (resolver: GetResolver) =>
  http.get('*/api/auth/list-sessions', resolver)

export const revokeSessionHandler = (resolver: PostResolver) =>
  http.post('*/api/auth/revoke-session', resolver)

export const revokeOtherSessionsHandler = (resolver: PostResolver) =>
  http.post('*/api/auth/revoke-other-sessions', resolver)

/** The signed-in story session plus a phone and a tablet, as `/api/auth/list-sessions` returns them. */
export const STORY_SESSIONS = [
  storySession({
    ...CURRENT_SESSION,
    userId: ADMIN_SESSION.user.id,
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
    ipAddress: '203.0.113.7',
  }),
  storySession({
    id: 'session-2',
    token: 'phone-token',
    userId: ADMIN_SESSION.user.id,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
    ipAddress: '198.51.100.24',
    updatedAt: '2026-05-31T18:00:00.000Z',
  }),
  storySession({
    id: 'session-3',
    token: 'tablet-token',
    userId: ADMIN_SESSION.user.id,
    userAgent:
      'Mozilla/5.0 (Linux; Android 15; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
    ipAddress: '',
    updatedAt: '2026-05-12T08:00:00.000Z',
  }),
]

function StoryReauthDialog() {
  useEffect(() => () => useReauthStore.getState().settle(false), [])
  return <ReauthDialog />
}

/** Mounts the re-auth dialog next to the story, as the app does once; unmounting dismisses an open prompt. */
export const withReauthDialog: Decorator = (Story) => (
  <>
    <Story />
    <StoryReauthDialog />
  </>
)

/** `within` plus button lookups by accessible name. */
export function withinButtons(element: HTMLElement) {
  const canvas = within(element)
  return {
    ...canvas,
    findButton: (name: string) => canvas.findByRole('button', { name }),
    getButton: (name: string) => canvas.getByRole('button', { name }),
    queryButton: (name: string) => canvas.queryByRole('button', { name }),
  }
}

export function findReauthDialog() {
  return within(document.body).findByRole('dialog', {
    name: 'Confirm it’s you',
  })
}

/** Types a password into the re-auth dialog and confirms it. */
export async function confirmReauthPassword() {
  const dialog = await findReauthDialog()
  const reauth = withinButtons(dialog)
  await userEvent.type(await reauth.findByLabelText(/password/iu), 'secret')
  await userEvent.click(reauth.getButton('Confirm'))
  return dialog
}

/** Picks the provider in the re-auth dialog. */
export async function continueReauthWith(provider: string) {
  const dialog = await findReauthDialog()
  await userEvent.click(
    await withinButtons(dialog).findButton(`Continue with ${provider}`),
  )
  return dialog
}
