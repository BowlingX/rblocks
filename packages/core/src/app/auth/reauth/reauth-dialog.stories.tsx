import { useEffect } from 'react'

import { HttpResponse } from 'msw/http'
import { delay } from 'msw/utils/delay'
import { expect, spyOn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { adminStoryDecorators } from '#app/admin/__fixtures__/admin-story-providers.jsx'
import {
  confirmReauthPassword,
  continueReauthWith,
  findReauthDialog,
  listAccountsHandler,
  reauthenticateHandler,
  serveAccountSetup,
  ssoStartHandler,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'

import { ReauthDialog } from './reauth-dialog.js'
import { requestReauth, useReauthStore } from './reauth-store.js'

function fakePopup() {
  const popup = {
    closed: false,
    focus() {},
    close() {
      popup.closed = true
    },
    location: { replace() {} },
  }
  return popup as unknown as Window
}

function stubPopup(blocked: boolean) {
  const popup = blocked ? null : fakePopup()
  const open = spyOn(window, 'open').mockReturnValue(popup)
  return () => {
    open.mockRestore()
    popup?.close()
  }
}

function OpenReauthDialog() {
  useEffect(() => {
    void requestReauth()
    return () => useReauthStore.getState().settle(false)
  }, [])
  return <ReauthDialog />
}

async function dialog() {
  return within(await findReauthDialog())
}

/**
 * The identity prompt raised when the server rejects a security-sensitive action
 * because the session is stale. It offers whatever proof the account can produce.
 */
const meta = preview.meta({
  title: 'Auth/ReauthDialog',
  component: ReauthDialog,
  render: () => <OpenReauthDialog />,
  decorators: adminStoryDecorators,
})

/** Waiting for the account's sign-in methods. */
export const Loading = meta.story({
  beforeEach: serveAccountSetup(
    {},
    listAccountsHandler(() => delay('infinite')),
  ),
})

/** The sign-in methods could not be loaded. */
export const LoadFailed = meta.story({
  beforeEach: serveAccountSetup(
    {},
    listAccountsHandler(() =>
      HttpResponse.json({ message: 'Unavailable' }, { status: 500 }),
    ),
  ),
  play: async () => {
    await (await dialog()).findByRole('button', { name: 'Try again' })
  },
})

/** The account has no proof left, so the only way out is to sign in again. */
export const Unavailable = meta.story({
  beforeEach: serveAccountSetup({ passwordSignInEnabled: false, linked: [] }),
  play: async () => {
    await (await dialog()).findByText('You cannot confirm right now')
  },
})

/** Choosing between the password and every linked provider. */
export const MethodPicker = meta.story({
  beforeEach: serveAccountSetup({ password: true, linked: ['google', 'okta'] }),
  play: async () => {
    const reauth = await dialog()
    await userEvent.click(
      await reauth.findByRole('button', { name: 'Use another way to confirm' }),
    )
    await reauth.findByText('How do you want to confirm?')
  },
})

/** The password is the only proof. */
export const Password = meta.story({
  beforeEach: serveAccountSetup({ password: true, linked: [] }),
  play: async () => {
    await (await dialog()).findByLabelText(/password/iu)
  },
})

/** Cancelling animates the dialog out with its content still in place. */
export const ClosesWithItsContent = meta.story({
  beforeEach: serveAccountSetup({ password: true, linked: [] }),
  play: async () => {
    const popup = await findReauthDialog()
    const reauth = within(popup)
    const password = await reauth.findByLabelText(/password/iu)
    await Promise.all(
      popup.getAnimations().map((animation) => animation.finished),
    )
    popup.style.setProperty('--blocks-transition-fast', '1s ease-out')
    await userEvent.click(reauth.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(popup).toHaveAttribute('data-ending-style'))
    await expect(password).toBeInTheDocument()
    await waitFor(() => expect(popup).not.toBeInTheDocument(), {
      timeout: 3000,
    })
  },
})

/** The password comes first; a linked provider is one switch away. */
export const PasswordWithAlternatives = meta.story({
  beforeEach: serveAccountSetup({ password: true }),
  play: async () => {
    await (
      await dialog()
    ).findByRole('button', { name: 'Use another way to confirm' })
  },
})

/** The password is being checked. */
export const PasswordSubmitting = meta.story({
  beforeEach: serveAccountSetup(
    { password: true },
    reauthenticateHandler(() => delay('infinite')),
  ),
  play: async () => {
    const reauth = within(await confirmReauthPassword())
    await expect(
      await reauth.findByRole('button', { name: 'Confirming…' }),
    ).toBeDisabled()
  },
})

/** A wrong password keeps the prompt open with a field error. */
export const PasswordRejected = meta.story({
  beforeEach: serveAccountSetup(
    { password: true },
    reauthenticateHandler(() =>
      HttpResponse.json(
        { code: 'INVALID_PASSWORD', message: 'Invalid password' },
        { status: 400 },
      ),
    ),
  ),
  play: async () => {
    const reauth = within(await confirmReauthPassword())
    const password = await reauth.findByLabelText(/password/iu)
    await waitFor(() =>
      expect(password).toHaveAttribute('aria-invalid', 'true'),
    )
  },
})

/** A linked provider is the only proof. */
export const Provider = meta.story({
  beforeEach: serveAccountSetup({ linked: ['google'] }),
  play: async () => {
    await (
      await dialog()
    ).findByRole('button', { name: 'Continue with Google' })
  },
})

/** The first linked provider comes first; the others are one switch away. */
export const ProviderWithAlternatives = meta.story({
  beforeEach: serveAccountSetup({ linked: ['google', 'okta'] }),
  play: async () => {
    await (
      await dialog()
    ).findByRole('button', { name: 'Use another way to confirm' })
  },
})

/** The provider pop-up is open and the dialog waits for it. */
export const ProviderWaiting = meta.story({
  beforeEach: [
    serveAccountSetup(
      { linked: ['google', 'okta'] },
      ssoStartHandler(() =>
        HttpResponse.json({ url: 'https://idp.example.com', redirect: true }),
      ),
    ),
    () => stubPopup(false),
  ],
  play: async () => {
    const reauth = within(await continueReauthWith('Google'))
    await expect(
      await reauth.findByRole('button', { name: 'Waiting for Google…' }),
    ).toBeDisabled()
  },
})

/** The browser blocked the pop-up. */
export const ProviderPopupBlocked = meta.story({
  beforeEach: [
    serveAccountSetup({ linked: ['google', 'okta'] }),
    () => stubPopup(true),
  ],
  play: async () => {
    await continueReauthWith('Google')
    await within(document.body).findByText(/blocked the sign-in window/iu)
  },
})

/** The server refused to start the provider sign-in. */
export const ProviderFailed = meta.story({
  beforeEach: [
    serveAccountSetup(
      { linked: ['google', 'okta'] },
      ssoStartHandler(() =>
        HttpResponse.json({ code: 'PROVIDER_DISABLED' }, { status: 403 }),
      ),
    ),
    () => stubPopup(false),
  ],
  play: async () => {
    await continueReauthWith('Google')
    await within(document.body).findByRole('alert')
  },
})
