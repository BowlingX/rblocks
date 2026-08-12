import { screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The dialog lazy-loads this form, and its module graph is expensive to
// transform. Importing it for side effects pays that during collection, which
// is untimed, rather than inside a hook that has to guess a timeout.
// oxlint-disable-next-line import/no-unassigned-import
import '#app/auth/password-confirm-form.jsx'
import { renderWithTheme } from '#ui/__tests__/render-with-theme.jsx'

import { ReauthDialog } from './reauth-dialog.js'
import { requestReauth, useReauthStore } from './reauth-store.js'

const reauthenticate = vi.fn()

vi.mock('#app/auth/client.jsx', () => ({
  useAuthClient: () => ({ reauthenticate }),
}))

function passwordInput() {
  return screen.queryByLabelText('Password', { selector: 'input' })
}

async function submitPassword(password: string) {
  const input = await screen.findByLabelText('Password', { selector: 'input' })
  await userEvent.type(input, password)
  await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
}

describe('ReauthDialog', () => {
  beforeEach(() => {
    reauthenticate.mockReset()
  })

  afterEach(() => {
    useReauthStore.getState().settle(false)
  })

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
