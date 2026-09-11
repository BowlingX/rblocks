import { expect, fn, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { CopyButton } from './copy-button.js'
import { CopyField } from './copy-field.js'

const writeText = fn()

const meta = preview.meta({
  title: 'UI/CopyButton',
  component: CopyButton,
  parameters: { layout: 'padded' },
  beforeEach: () => {
    writeText.mockClear()
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
  },
})

/** Copies the value and confirms with a check icon for a moment. */
export const Default = meta.story({
  args: { value: 'client-id-123' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Copy' }))
    await expect(writeText).toHaveBeenCalledWith('client-id-123')
  },
})

/** A read-only field that pairs the value with the copy button. */
export const Field = meta.story({
  render: () => (
    <div style={{ maxWidth: 420 }}>
      <CopyField
        aria-label="Callback URL"
        value="https://cms.example.com/api/auth/sso/callback/okta"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByLabelText('Callback URL')).toHaveAttribute(
      'readonly',
    )
    await userEvent.click(canvas.getByRole('button', { name: 'Copy' }))
    await expect(writeText).toHaveBeenCalledWith(
      'https://cms.example.com/api/auth/sso/callback/okta',
    )
  },
})
