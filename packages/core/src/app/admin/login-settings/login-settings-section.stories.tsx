import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { SAMPLE_SETTINGS } from '../__fixtures__/admin-story-mocks.js'
import { LoginSettingsForm } from './login-settings-section.js'

const onSave = fn(async () => {})

const meta = preview.meta({
  title: 'App/Admin/LoginSettings',
  component: LoginSettingsForm,
  parameters: { layout: 'padded' },
  args: { saving: false, onSave },
  beforeEach: () => {
    onSave.mockClear()
  },
})

/** Password sign-in can be switched off once a provider and a linked admin exist. */
export const Enabled = meta.story({
  args: { settings: SAMPLE_SETTINGS },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const toggle = canvas.getByRole('switch', {
      name: 'Allow email and password sign-in',
    })
    await expect(canvas.getByRole('button', { name: 'Save' })).toBeDisabled()
    await userEvent.click(toggle)
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({
        passwordSignInEnabled: false,
        passkeySignInEnabled: true,
        secondFactorRequired: false,
      }),
    )
  },
})

/** Blockers keep the switch on and explain what is missing. */
export const Blocked = meta.story({
  args: {
    settings: {
      ...SAMPLE_SETTINGS,
      passwordSignInBlockers: [
        'no_enabled_provider',
        'no_admin_with_external_account',
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByRole('switch', { name: 'Allow email and password sign-in' }),
    ).toHaveAttribute('aria-disabled', 'true')
    await expect(
      canvas.getByText('Enable at least one identity provider.'),
    ).toBeInTheDocument()

    const secondFactor = canvas.getByRole('switch', {
      name: 'Require a second factor',
    })
    await expect(secondFactor).not.toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(secondFactor)
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({
        passwordSignInEnabled: true,
        passkeySignInEnabled: true,
        secondFactorRequired: true,
      }),
    )
  },
})

/** Enforcement stays off until the acting admin has a factor of their own. */
export const WithoutOwnFactor = meta.story({
  args: {
    settings: { ...SAMPLE_SETTINGS, canRequireSecondFactor: false },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByRole('switch', { name: 'Require a second factor' }),
    ).toHaveAttribute('aria-disabled', 'true')
    await expect(
      canvas.getByText(
        'Set up an authenticator app or a passkey for your own account first.',
      ),
    ).toBeInTheDocument()
  },
})
