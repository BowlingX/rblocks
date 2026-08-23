import { useState } from 'react'

import { expect } from 'storybook/test'

import preview from '#.storybook/preview'

import { NumberField } from './number-field.js'

/**
 * A number input field with increment/decrement buttons.
 * Based on Base UI NumberField component.
 */
const meta = preview.meta({
  title: 'UI/Form/NumberField',
  component: NumberField,
})

/**
 * Basic number field
 */
export const Simple = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: 0,
  },
})

/**
 * With placeholder text
 */
export const WithPlaceholder = meta.story({
  args: {
    placeholder: 'Enter a number',
  },
})

/**
 * With min and max constraints
 */
export const WithMinMax = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: 5,
    min: 0,
    max: 10,
  },
})

/**
 * With step value
 */
export const WithStep = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: 0,
    step: 5,
  },
})

/**
 * Decimal step (for floats)
 */
export const DecimalStep = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: 0.5,
    step: 0.1,
    min: 0,
    max: 1,
  },
})

/**
 * With a unit suffix rendered at the end of the field
 */
export const WithUnit = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: 1024,
    min: 0,
    unit: 'px',
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.textContent).toContain('px')
  },
})

/**
 * Without increment/decrement buttons
 */
export const WithoutButtons = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: 42,
    showButtons: false,
  },
})

/**
 * Disabled state
 */
export const Disabled = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: 10,
    disabled: true,
  },
})

/**
 * Readonly state — shows value but prevents editing
 */
export const Readonly = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: 42,
    readOnly: true,
  },
})

/**
 * Controlled number field with external state
 */
export const Controlled = meta.story({
  parameters: { a11y: { test: 'todo' } },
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
})

/**
 * Quantity selector example
 */
export const QuantitySelector = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: 1,
    min: 1,
    max: 99,
    step: 1,
  },
})

/**
 * Percentage input example
 */
export const PercentageInput = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: 50,
    min: 0,
    max: 100,
    step: 1,
  },
})
