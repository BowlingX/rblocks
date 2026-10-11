import { screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithTheme } from '#ui/__tests__/render-with-theme.jsx'

import { OtpInput } from './otp-input.js'

function getSlots() {
  return screen
    .getAllByRole('textbox')
    .filter((el) => el.getAttribute('type') !== 'hidden')
}

describe('OtpInput', () => {
  it('renders the requested number of slots', () => {
    renderWithTheme(<OtpInput length={4} />)
    expect(getSlots()).toHaveLength(4)
  })

  it('advances focus while typing and reports the value', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    renderWithTheme(<OtpInput length={4} onValueChange={onValueChange} />)

    const slots = getSlots()
    await user.click(slots[0]!)
    await user.keyboard('12')

    expect(onValueChange).toHaveBeenLastCalledWith('12', expect.anything())
    expect(slots[2]).toHaveFocus()
  })

  it('fires onValueComplete when all slots are filled', async () => {
    const user = userEvent.setup()
    const onValueComplete = vi.fn()
    renderWithTheme(<OtpInput length={4} onValueComplete={onValueComplete} />)

    await user.click(getSlots()[0]!)
    await user.keyboard('1234')

    expect(onValueComplete).toHaveBeenCalledWith('1234', expect.anything())
  })

  it('distributes pasted characters across slots', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    renderWithTheme(<OtpInput length={6} onValueChange={onValueChange} />)

    await user.click(getSlots()[0]!)
    await user.paste('987654')

    expect(onValueChange).toHaveBeenLastCalledWith('987654', expect.anything())
  })

  it('focuses the first slot when initialFocus is set', () => {
    renderWithTheme(<OtpInput length={4} initialFocus />)
    expect(getSlots()[0]).toHaveFocus()
  })

  it('rejects non-numeric input by default', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    renderWithTheme(<OtpInput length={4} onValueChange={onValueChange} />)

    await user.click(getSlots()[0]!)
    await user.keyboard('ab')

    expect(onValueChange).not.toHaveBeenCalled()
  })
})
