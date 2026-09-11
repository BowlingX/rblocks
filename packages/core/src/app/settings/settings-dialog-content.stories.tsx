import { HttpResponse, http } from 'msw'
import { expect, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { AdminStoryProviders } from '#app/admin/__fixtures__/admin-story-providers.jsx'
import {
  ADMIN_SESSION,
  sessionHandler,
  withAuthClient,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import { mockPublicLoginOptionsQueryBlocks } from '#cms/static/__mocks__/msw.js'

import { SettingsDialogContent } from './settings-dialog-content.js'

const NOW = '2026-06-01T10:00:00.000Z'

function loginOptionsHandler(passwordSignInEnabled: boolean) {
  return mockPublicLoginOptionsQueryBlocks(() =>
    HttpResponse.json({
      data: {
        loginOptions: {
          __typename: 'LoginOption' as const,
          passwordSignInEnabled,
        },
        publicIdentityProviders: {
          __typename: 'PublicIdentityProviderConnection' as const,
          nodes: [
            {
              __typename: 'PublicIdentityProvider' as const,
              providerId: 'google',
              displayName: 'Google',
            },
            {
              __typename: 'PublicIdentityProvider' as const,
              providerId: 'okta',
              displayName: 'Okta',
            },
          ],
        },
      },
    }),
  )
}

function accountHandlers(withPassword: boolean) {
  const accounts = [
    {
      id: 'acc-google',
      providerId: 'google',
      accountId: 'g-1',
      createdAt: NOW,
      updatedAt: NOW,
      scopes: [],
    },
  ]
  if (withPassword) {
    accounts.push({
      id: 'acc-credential',
      providerId: 'credential',
      accountId: 'user-admin',
      createdAt: NOW,
      updatedAt: NOW,
      scopes: [],
    })
  }
  return [
    http.get('*/api/auth/list-accounts', () => HttpResponse.json(accounts)),
    http.get('*/api/auth/passkey/list-user-passkeys', () =>
      HttpResponse.json([]),
    ),
  ]
}

/**
 * The account settings over mocked data; the linked-accounts block lists
 * every enabled provider and password forms follow the login settings.
 */
const meta = preview.meta({
  title: 'App/Settings/SettingsDialogContent',
  component: SettingsDialogContent,
  parameters: { layout: 'padded' },
  decorators: [
    withAuthClient,
    (Story) => (
      <AdminStoryProviders>
        <Story />
      </AdminStoryProviders>
    ),
  ],
})

/** Password sign-in on: email and password forms plus linked accounts. */
export const Default = meta.story({
  beforeEach({ msw }) {
    msw.use(
      sessionHandler(ADMIN_SESSION),
      loginOptionsHandler(true),
      ...accountHandlers(true),
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('button', { name: 'Disconnect' }),
    ).toBeEnabled()
    await expect(
      canvas.getByRole('button', { name: 'Connect' }),
    ).toBeInTheDocument()
    await expect(
      canvas.getByRole('button', { name: 'Change password' }),
    ).toBeInTheDocument()
  },
})

/** Password sign-in off: the forms give way to a note and the only provider is locked. */
export const PasswordSignInDisabled = meta.story({
  beforeEach({ msw }) {
    msw.use(
      sessionHandler(ADMIN_SESSION),
      loginOptionsHandler(false),
      ...accountHandlers(false),
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('button', { name: 'Disconnect' }),
    ).toBeDisabled()
    await expect(
      canvas.queryByRole('button', { name: 'Change password' }),
    ).toBeNull()
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Password sign-in is switched off',
    )
  },
})
