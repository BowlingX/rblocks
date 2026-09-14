import { HttpResponse, http } from 'msw'
import { expect, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { adminStoryDecorators } from '#app/admin/__fixtures__/admin-story-providers.jsx'
import {
  ADMIN_SESSION,
  loginOptionsHandler,
  sessionHandler,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'

import { SettingsDialogContent } from './settings-dialog-content.js'

const NOW = '2026-06-01T10:00:00.000Z'

function storyHandlers(
  withPassword: boolean,
  { passwordSignInEnabled = true, withProvider = true } = {},
) {
  return [
    sessionHandler(ADMIN_SESSION),
    loginOptionsHandler({ passwordSignInEnabled }),
    ...accountHandlers(withPassword, withProvider),
  ]
}

function account(id: string, providerId: string, accountId: string) {
  return {
    id,
    providerId,
    accountId,
    createdAt: NOW,
    updatedAt: NOW,
    scopes: [],
  }
}

function accountHandlers(withPassword: boolean, withProvider = true) {
  const accounts = withProvider ? [account('acc-google', 'google', 'g-1')] : []
  if (withPassword) {
    accounts.push(account('acc-credential', 'credential', 'user-admin'))
  }
  return [
    http.get('*/api/auth/list-accounts', () => HttpResponse.json(accounts)),
    http.get('*/api/auth/passkey/list-user-passkeys', () =>
      HttpResponse.json([]),
    ),
  ]
}

/**
 * The account settings over mocked data, grouped into tabs; the linked-accounts
 * block lists every enabled provider and password forms follow the login settings.
 */
const meta = preview.meta({
  title: 'App/Settings/SettingsDialogContent',
  component: SettingsDialogContent,
  parameters: { layout: 'padded' },
  decorators: adminStoryDecorators,
})

/** Password sign-in on: the Account tab holds email, password and linked accounts. */
export const Default = meta.story({
  beforeEach({ msw }) {
    msw.use(...storyHandlers(true))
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

/** An account with no password is offered one instead of the change form. */
export const WithoutPassword = meta.story({
  beforeEach({ msw }) {
    msw.use(...storyHandlers(false))
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('button', { name: 'Set a password' }),
    ).toBeInTheDocument()
    await expect(
      canvas.queryByRole('button', { name: 'Change password' }),
    ).toBeNull()
  },
})

/** Password sign-in off: the forms give way to a note and the only provider is locked. */
export const PasswordSignInDisabled = meta.story({
  beforeEach({ msw }) {
    msw.use(...storyHandlers(false, { passwordSignInEnabled: false }))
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

/** The Security tab holds passkeys and two-factor authentication. */
export const SecurityTab = meta.story({
  beforeEach({ msw }) {
    msw.use(...storyHandlers(true))
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('tab', { name: 'Security' }))
    await expect(
      await canvas.findByRole('button', { name: 'Add passkey' }),
    ).toBeInTheDocument()
    await expect(
      canvas.getByRole('heading', { name: 'Two-factor authentication' }),
    ).toBeInTheDocument()
  },
})

/** The site requires a factor, so the only one on the account cannot be removed. */
export const SecondFactorEnforced = meta.story({
  beforeEach({ msw }) {
    msw.use(
      sessionHandler({
        ...ADMIN_SESSION,
        user: { ...ADMIN_SESSION.user, twoFactorEnabled: true },
        secondFactorEnforced: true,
      }),
      loginOptionsHandler({}),
      ...accountHandlers(true),
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('tab', { name: 'Security' }))
    await expect(
      await canvas.findByText(/your last one cannot be removed/u),
    ).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Disable' })).toBeDisabled()
  },
})

/** Nothing but a password guards the account, so the Security tab is offered. */
export const SecondFactorReminder = meta.story({
  beforeEach({ msw }) {
    msw.use(...storyHandlers(true, { withProvider: false }))
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const goToSecurity = await canvas.findByRole('button', {
      name: 'Go to Security',
    })
    await userEvent.click(goToSecurity)
    await expect(
      await canvas.findByRole('button', { name: 'Add passkey' }),
    ).toBeInTheDocument()
  },
})
