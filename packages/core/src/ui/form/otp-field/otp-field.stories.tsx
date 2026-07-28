import { useState } from 'react'

import preview from '#.storybook/preview'

import { OtpField, OtpInput } from './index.js'

/**
 * One-time password input built on Base UI OTP Field. `OtpInput` renders a
 * complete field with the given number of slots; the `OtpField` namespace
 * exposes `Root`, `Input` and `Separator` for custom compositions.
 */
const meta = preview.meta({
  title: 'UI/Form/OtpField',
  component: OtpInput,
  parameters: {
    layout: 'padded',
  },
})

/**
 * Default six-digit numeric code input.
 */
export const Default = meta.story({
  parameters: { a11y: { test: 'todo' } },
})

/**
 * Four-digit variant.
 */
export const FourDigits = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    length: 4,
  },
})

/**
 * Masked input for sensitive codes.
 */
export const Masked = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    mask: true,
  },
})

/**
 * Disabled state.
 */
export const Disabled = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    disabled: true,
    defaultValue: '123',
  },
})

/**
 * Controlled value with completion feedback.
 */
export const Controlled = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: function ControlledStory() {
    const [value, setValue] = useState('')
    const [complete, setComplete] = useState(false)
    return (
      <div style={{ display: 'grid', gap: 8 }}>
        <OtpInput
          value={value}
          onValueChange={(next) => {
            setValue(next)
            setComplete(false)
          }}
          onValueComplete={() => setComplete(true)}
        />
        <output>{complete ? `Complete: ${value}` : `Value: ${value}`}</output>
      </div>
    )
  },
})

/**
 * Custom composition with a separator between groups, using the namespace
 * parts directly.
 */
export const WithSeparator = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => (
    <OtpField.Root length={6}>
      <OtpField.Input />
      <OtpField.Input />
      <OtpField.Input />
      <OtpField.Separator>–</OtpField.Separator>
      <OtpField.Input />
      <OtpField.Input />
      <OtpField.Input />
    </OtpField.Root>
  ),
})
