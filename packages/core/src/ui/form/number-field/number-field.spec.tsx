import { screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithTheme } from '../../__tests__/render-with-theme.js'
import { NumberField } from './number-field.js'

describe('NumberField', () => {
  it('formats in the react-intl locale', () => {
    renderWithTheme(<NumberField defaultValue={2.5} />, 'de')
    expect(screen.getByRole('textbox')).toHaveValue('2,5')
  })

  it('parses typed input in the react-intl locale', async () => {
    const onValueChange = vi.fn()
    renderWithTheme(<NumberField onValueChange={onValueChange} />, 'de')

    await userEvent.type(screen.getByRole('textbox'), '1,5')

    expect(onValueChange).toHaveBeenLastCalledWith(1.5, expect.anything())
  })

  it('prefers an explicit locale', () => {
    renderWithTheme(<NumberField defaultValue={2.5} locale="en" />, 'de')
    expect(screen.getByRole('textbox')).toHaveValue('2.5')
  })
})
