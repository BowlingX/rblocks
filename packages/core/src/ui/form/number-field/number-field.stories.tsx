import { useState } from 'react'

import type { Meta, StoryObj } from '@storybook/react-vite'

import { NumberField } from './number-field.js'

/**
 * A number input field with increment/decrement buttons.
 * Based on Base UI NumberField component.
 */
const meta: Meta<typeof NumberField> = {
  title: 'UI/Form/NumberField',
  component: NumberField,
}

export default meta

type Story = StoryObj<typeof NumberField>

/**
 * Basic number field
 */
export const Simple: Story = {
  args: {
    defaultValue: 0,
  },
}

/**
 * With placeholder text
 */
export const WithPlaceholder: Story = {
  args: {
    placeholder: 'Enter a number',
  },
}

/**
 * With min and max constraints
 */
export const WithMinMax: Story = {
  args: {
    defaultValue: 5,
    min: 0,
    max: 10,
  },
}

/**
 * With step value
 */
export const WithStep: Story = {
  args: {
    defaultValue: 0,
    step: 5,
  },
}

/**
 * Decimal step (for floats)
 */
export const DecimalStep: Story = {
  args: {
    defaultValue: 0.5,
    step: 0.1,
    min: 0,
    max: 1,
  },
}

/**
 * Without increment/decrement buttons
 */
export const WithoutButtons: Story = {
  args: {
    defaultValue: 42,
    showButtons: false,
  },
}

/**
 * Disabled state
 */
export const Disabled: Story = {
  args: {
    defaultValue: 10,
    disabled: true,
  },
}

/**
 * Readonly state — shows value but prevents editing
 */
export const Readonly: Story = {
  args: {
    defaultValue: 42,
    readOnly: true,
  },
}

/**
 * Controlled number field with external state
 */
export const Controlled: Story = {
  render: function Render() {
    const [value, setValue] = useState<number | null>(25)
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <NumberField value={value} onValueChange={setValue} min={0} max={100} />
        <p
          style={{
            fontSize: '0.75rem',
            color: 'var(--blocks-muted-foreground)',
          }}
        >
          Value: {value ?? 'null'}
        </p>
      </div>
    )
  },
}

/**
 * Quantity selector example
 */
export const QuantitySelector: Story = {
  args: {
    defaultValue: 1,
    min: 1,
    max: 99,
    step: 1,
  },
}

/**
 * Percentage input example
 */
export const PercentageInput: Story = {
  args: {
    defaultValue: 50,
    min: 0,
    max: 100,
    step: 1,
  },
}
