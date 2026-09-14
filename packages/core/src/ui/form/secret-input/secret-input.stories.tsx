import { useState } from 'react'

import { expect, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { SecretInput } from './secret-input.js'

const meta = preview.meta({
  title: 'UI/Form/SecretInput',
  component: SecretInput,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 320 }}>
        <Story />
      </div>
    ),
  ],
})

/** The eye toggle flips between hidden and readable text. */
export const Default = meta.story({
  args: { defaultValue: 'hunter2', 'aria-label': 'Client secret' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByLabelText('Client secret')
    await expect(input).toHaveAttribute('type', 'password')
    await userEvent.click(canvas.getByRole('button', { name: 'Show secret' }))
    await expect(input).toHaveAttribute('type', 'text')
    await userEvent.click(canvas.getByRole('button', { name: 'Hide secret' }))
    await expect(input).toHaveAttribute('type', 'password')
  },
})

function StoredSecret() {
  const [value, setValue] = useState('')
  return (
    <SecretInput
      isSet
      aria-label="Client secret"
      value={value}
      onChange={(event) => setValue(event.target.value)}
    />
  )
}

/** A stored secret is never echoed; `Replace` opens an empty input. */
export const IsSet = meta.story({
  render: () => <StoredSecret />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByDisplayValue('A secret is stored'),
    ).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: 'Replace' }))
    const input = canvas.getByLabelText('Client secret')
    await expect(input).toHaveValue('')
    await expect(input).toHaveFocus()
    await userEvent.type(input, 'new-secret')
    await expect(input).toHaveValue('new-secret')
  },
})
