import type { ReactElement } from 'react'

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { IntlProvider } from 'react-intl'
import { afterEach, describe, expect, it } from 'vitest'

import { ThemeProvider } from '#ui/theme'

import { Toast, Toaster, useToast } from './index.js'

afterEach(() => {
  cleanup()
})

function AddToastButton() {
  const toast = useToast()
  return (
    <button
      type="button"
      onClick={() =>
        toast.add({ title: 'Saved', description: 'Your changes were saved.' })
      }
    >
      Notify
    </button>
  )
}

function renderWithToaster(ui: ReactElement) {
  return render(ui, {
    wrapper: ({ children }) => (
      <IntlProvider locale="en" defaultLocale="en">
        <ThemeProvider>
          <Toast.Provider>
            {children}
            <Toaster />
          </Toast.Provider>
        </ThemeProvider>
      </IntlProvider>
    ),
  })
}

describe('Toast', () => {
  it('shows a toast added via useToast', async () => {
    const user = userEvent.setup()
    renderWithToaster(<AddToastButton />)

    await user.click(screen.getByRole('button', { name: 'Notify' }))

    expect(await screen.findByText('Saved')).toBeInTheDocument()
    expect(screen.getByText('Your changes were saved.')).toBeInTheDocument()
  })

  it('removes the toast when dismissed', async () => {
    const user = userEvent.setup()
    renderWithToaster(<AddToastButton />)

    await user.click(screen.getByRole('button', { name: 'Notify' }))
    await screen.findByText('Saved')

    await user.click(screen.getByLabelText('Dismiss'))

    await waitFor(() => {
      expect(screen.queryByText('Saved')).not.toBeInTheDocument()
    })
  })
})
