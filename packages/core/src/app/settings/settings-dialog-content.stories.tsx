import { HttpResponse, http } from 'msw'
import { expect, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { adminStoryDecorators } from '#app/admin/__fixtures__/admin-story-providers.jsx'
import {
  ADMIN_SESSION,
  loginOptionsHandler,
  sessionHandler,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'

import { SettingsDialogContent } from './settings-dialog-content.js'

const NOW = '2026-06-01T10:00:00.000Z'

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
  decorators: adminStoryDecorators,
})

/** Password sign-in on: email and password forms plus linked accounts. */
export const Default = meta.story({
  beforeEach({ msw }) {
    msw.use(
      sessionHandler(ADMIN_SESSION),
      loginOptionsHandler(),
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
      loginOptionsHandler({ passwordSignInEnabled: false }),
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
