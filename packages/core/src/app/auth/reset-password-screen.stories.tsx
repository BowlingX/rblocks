import { MemoryRouter } from 'react-router'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { SAMPLE_PUBLIC_PROVIDERS } from './__fixtures__/auth-story-mocks.jsx'
import { InviteSignedInPanel } from './reset-password-panels.js'
import { ResetPasswordScreen } from './reset-password-screen.js'

/**
 * Landing screen for better-auth's password-reset links. A valid link arrives
 * with a `token` and shows the new-password form; invalid or expired links
 * arrive with an `error` (or no token) and offer to re-request a link.
 */
const meta = preview.meta({
  title: 'Auth/ResetPasswordScreen',
  component: ResetPasswordScreen,
  parameters: {
    layout: 'fullscreen',
  },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
})

/**
 * Valid link — the new-password form is shown.
 */
export const WithToken = meta.story({
  args: {
    token: 'valid-token',
    onResetPassword: fn(),
    onRequestReset: fn(),
  },
})

/**
 * Invalid or expired link — offers to request a fresh one.
 */
export const InvalidLink = meta.story({
  args: {
    token: null,
    error: 'INVALID_TOKEN',
    onResetPassword: fn(),
    onRequestReset: fn(),
  },
})

/**
 * Opened without a token, e.g. a truncated link.
 */
export const MissingToken = meta.story({
  args: {
    token: null,
    onResetPassword: fn(),
    onRequestReset: fn(),
  },
})

/**
 * An invitation link: the screen welcomes the new account and, once the
 * password is set, hands over to the login screen instead of confirming.
 */
export const InviteSetsPassword = meta.story({
  args: {
    token: 'invite-token',
    invite: true,
    onResetPassword: fn(async () => ({ data: {}, error: null })),
    onRequestReset: fn(),
    onResetComplete: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByText(
        'Welcome! Choose how you want to sign in to finish setting up your account.',
      ),
    ).toBeVisible()

    await userEvent.type(
      canvas.getByLabelText('New password'),
      'a-long-enough-password',
    )
    await userEvent.click(
      canvas.getByRole('button', { name: 'Set new password' }),
    )

    await waitFor(() => expect(args.onResetComplete).toHaveBeenCalled())
    await expect(canvas.queryByText('Reset your password')).toBeNull()
  },
})

/** An invitation also offers a passkey and the identity providers instead of a password. */
export const InviteOffersPasskeyAndProviders = meta.story({
  args: {
    token: 'invite-token',
    invite: true,
    providers: SAMPLE_PUBLIC_PROVIDERS,
    onProviderSignIn: fn(),
    onSetUpPasskey: fn(),
    onResetPassword: fn(),
    onRequestReset: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      canvas.getByRole('button', { name: 'Set up a passkey' }),
    )
    await expect(args.onSetUpPasskey).toHaveBeenCalled()

    await userEvent.click(
      canvas.getByRole('button', { name: 'Continue with Okta' }),
    )
    await expect(args.onProviderSignIn).toHaveBeenCalledWith('okta')
  },
})

/** With password sign-in off, an invitation offers only a passkey and the identity providers. */
export const InviteWithoutPassword = meta.story({
  args: {
    token: 'invite-token',
    invite: true,
    passwordSignIn: false,
    providers: SAMPLE_PUBLIC_PROVIDERS,
    onProviderSignIn: fn(),
    onSetUpPasskey: fn(),
    onResetPassword: fn(),
    onRequestReset: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Set up your account')).toBeVisible()
    await expect(canvas.queryByLabelText('New password')).toBeNull()

    await userEvent.click(
      canvas.getByRole('button', { name: 'Set up a passkey' }),
    )
    await expect(args.onSetUpPasskey).toHaveBeenCalled()
  },
})

const signOut = fn()

/** An invitation opened while someone else is signed in asks to sign out first. */
export const InviteWhileSignedIn = meta.story({
  args: { token: null, onResetPassword: fn(), onRequestReset: fn() },
  beforeEach: () => {
    signOut.mockClear()
  },
  render: () => (
    <InviteSignedInPanel email="ada@example.com" onSignOut={signOut} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByText(
        'You are signed in as ada@example.com. Sign out to accept this invitation.',
      ),
    ).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Sign out' }))
    await expect(signOut).toHaveBeenCalled()
  },
})
