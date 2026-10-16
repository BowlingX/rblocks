import { screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The dialog lazy-loads its methods, and that module graph is expensive to
// transform. Importing it for side effects pays that during collection, which
// is untimed, rather than inside the first test that opens the dialog.
// oxlint-disable-next-line import/no-unassigned-import
import '#app/auth/reauth/reauth-methods.jsx'
import { renderWithTheme } from '#ui/__tests__/render-with-theme.jsx'

import { ReauthDialog } from './reauth-dialog.js'
import { requestReauth, useReauthStore } from './reauth-store.js'

const USER_ID = 'user-a'

const reauthenticate = vi.fn()
const refreshSession = vi.fn()
let accounts: { id: string; providerId: string }[] | null = null
let accountsError: unknown = null
const reloadAccounts = vi.fn()
const signInPasskey = vi.fn()
const signOut = vi.fn()
const startProviderReauth = vi.fn()

let passkeys: { id: string }[] = []
let loginOptions = {
  ready: true,
  passwordSignInEnabled: true,
  passkeySignInEnabled: true,
  providers: [{ providerId: 'google', displayName: 'Google' }],
}

vi.mock('#app/auth/client.jsx', () => ({
  useAuthClient: () => ({
    reauthenticate,
    refreshSession,
    signOut,
    signIn: { passkey: signInPasskey },
    useListAccounts: () => ({
      data: accounts,
      error: accountsError,
      isPending: accounts === null && !accountsError,
      refetch: reloadAccounts,
    }),
  }),
  useListPasskeys: () => ({ data: passkeys, error: null, isPending: false }),
  useSession: () => ({ data: { user: { id: USER_ID } } }),
}))

vi.mock('#app/auth/sso/use-public-login-options.js', () => ({
  usePublicLoginOptions: () => loginOptions,
}))

vi.mock('#app/auth/sso/start-provider-reauth.js', () => ({
  startProviderReauth: (...args: unknown[]) => startProviderReauth(...args),
}))

const CREDENTIAL = { id: 'cred', providerId: 'credential' }
const GOOGLE = { id: 'acc-google', providerId: 'google' }

function passwordInput() {
  return screen.queryByLabelText('Password', { selector: 'input' })
}

async function submitPassword(password: string) {
  const input = await screen.findByLabelText('Password', { selector: 'input' })
  await userEvent.type(input, password)
  await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
}

beforeEach(() => {
  vi.resetAllMocks()
  passkeys = []
  loginOptions = {
    ready: true,
    passwordSignInEnabled: true,
    passkeySignInEnabled: true,
    providers: [{ providerId: 'google', displayName: 'Google' }],
  }
  accounts = [CREDENTIAL, GOOGLE]
  accountsError = null
})

afterEach(() => {
  useReauthStore.getState().settle(false)
  vi.restoreAllMocks()
})

describe('ReauthDialog with a password', () => {
  it('stays closed until re-authentication is requested', () => {
    renderWithTheme(<ReauthDialog />)
    expect(passwordInput()).toBeNull()
  })

  it('resolves the request after a successful confirmation', async () => {
    reauthenticate.mockResolvedValue({ data: { status: true }, error: null })
    renderWithTheme(<ReauthDialog />)

    const pending = requestReauth()
    await submitPassword('correct-horse')

    expect(reauthenticate).toHaveBeenCalledWith({ password: 'correct-horse' })
    await expect(pending).resolves.toBe(true)
    await waitFor(() => expect(passwordInput()).toBeNull())
  })

  it('keeps the prompt open and shows an error for a wrong password', async () => {
    reauthenticate.mockResolvedValue({
      data: null,
      error: { code: 'INVALID_PASSWORD' },
    })
    renderWithTheme(<ReauthDialog />)

    const pending = requestReauth()
    await submitPassword('wrong')

    expect(
      await screen.findByText('Your password is incorrect.'),
    ).toBeInTheDocument()
    expect(passwordInput()).toBeInTheDocument()

    const settled = await Promise.race([
      pending,
      Promise.resolve('still-pending'),
    ])
    expect(settled).toBe('still-pending')
  })

  it('resolves false when cancelled', async () => {
    renderWithTheme(<ReauthDialog />)

    const pending = requestReauth()
    await screen.findByLabelText('Password', { selector: 'input' })
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    await expect(pending).resolves.toBe(false)
    expect(reauthenticate).not.toHaveBeenCalled()
  })
})

describe('ReauthDialog without a password', () => {
  beforeEach(() => {
    accounts = [GOOGLE]
  })

  it('never asks for a password it cannot verify', async () => {
    renderWithTheme(<ReauthDialog />)
    void requestReauth()

    await screen.findByRole('button', { name: 'Continue with Google' })
    expect(passwordInput()).toBeNull()
  })

  it('confirms with a passkey and resolves the request', async () => {
    passkeys = [{ id: 'pk-1' }]
    signInPasskey.mockResolvedValue({
      data: { user: { id: USER_ID } },
      error: null,
    })
    renderWithTheme(<ReauthDialog />)

    const pending = requestReauth()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Use a passkey' }),
    )

    await expect(pending).resolves.toBe(true)
  })

  it('refuses a passkey belonging to another account', async () => {
    passkeys = [{ id: 'pk-1' }]
    signInPasskey.mockResolvedValue({
      data: { user: { id: 'user-b' } },
      error: null,
    })
    renderWithTheme(<ReauthDialog />)

    const pending = requestReauth()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Use a passkey' }),
    )

    expect(
      await screen.findByText(/signed in as someone else/iu),
    ).toBeInTheDocument()
    const settled = await Promise.race([
      pending,
      Promise.resolve('still-pending'),
    ])
    expect(settled).toBe('still-pending')
  })

  it.each([
    [
      'is cancelled',
      'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY',
      /timed out or was cancelled/iu,
    ],
    ['fails unexpectedly', 'AUTH_CANCELLED', /could not be verified/iu],
  ])(
    'keeps the prompt open when a passkey ceremony %s',
    async (_, code, message) => {
      passkeys = [{ id: 'pk-1' }]
      signInPasskey.mockResolvedValue({ data: null, error: { code } })
      renderWithTheme(<ReauthDialog />)

      const pending = requestReauth()
      await userEvent.click(
        await screen.findByRole('button', { name: 'Use a passkey' }),
      )

      expect(await screen.findByText(message)).toBeInTheDocument()
      const settled = await Promise.race([
        pending,
        Promise.resolve('still-pending'),
      ])
      expect(settled).toBe('still-pending')
    },
  )

  it('confirms through the identity provider popup', async () => {
    startProviderReauth.mockResolvedValue({ status: 'confirmed' })
    renderWithTheme(<ReauthDialog />)

    const pending = requestReauth()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Continue with Google' }),
    )

    expect(startProviderReauth).toHaveBeenCalledWith(
      expect.anything(),
      'google',
      USER_ID,
    )
    await expect(pending).resolves.toBe(true)
    expect(refreshSession).toHaveBeenCalled()
  })

  it('explains a blocked popup and stays open', async () => {
    startProviderReauth.mockResolvedValue({ status: 'blocked' })
    renderWithTheme(<ReauthDialog />)

    const pending = requestReauth()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Continue with Google' }),
    )

    expect(
      await screen.findByText(/blocked the sign-in window/iu),
    ).toBeInTheDocument()
    const settled = await Promise.race([
      pending,
      Promise.resolve('still-pending'),
    ])
    expect(settled).toBe('still-pending')
  })

  it('offers signing in again when nothing is left to confirm with', async () => {
    loginOptions = { ...loginOptions, providers: [] }
    signOut.mockResolvedValue({})
    const reload = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      ...window.location,
      reload,
    } as unknown as Location)
    renderWithTheme(<ReauthDialog />)

    void requestReauth()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Sign in again' }),
    )

    await vi.waitFor(() => expect(signOut).toHaveBeenCalled())
    await vi.waitFor(() => expect(reload).toHaveBeenCalled())
  })
})

describe('ReauthDialog method switching', () => {
  it('lets the user pick another way to confirm', async () => {
    passkeys = [{ id: 'pk-1' }]
    renderWithTheme(<ReauthDialog />)

    void requestReauth()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Use another way to confirm' }),
    )
    await userEvent.click(
      await screen.findByRole('button', { name: 'Use a passkey' }),
    )

    expect(
      await screen.findByRole('heading', { name: 'Confirm with a passkey' }),
    ).toBeInTheDocument()
  })

  it('reports a failure loading the sign-in methods', async () => {
    accounts = null
    accountsError = { status: 500 }
    renderWithTheme(<ReauthDialog />)

    void requestReauth()

    expect(
      await screen.findByText(/sign-in methods could not be loaded/iu),
    ).toBeInTheDocument()
  })
})
