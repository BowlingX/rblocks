import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Select } from './select'

/**
 * A select component, intended for simple values
 */
const meta: Meta<typeof Select> = {
  title: 'UI/Form/Select',
  component: Select,
  parameters: {
    a11y: { test: 'error' },
  },
}

export default meta

type Story = StoryObj<typeof Select>

const defaultOptions = [
  { label: 'Red', value: 'red' },
  { label: 'Blue', value: 'blue' },
  { label: 'Green', value: 'green' },
  { label: 'Yellow', value: 'yellow' },
  { label: 'Purple', value: 'purple' },
  { label: 'Orange', value: 'orange' },
  { label: 'Pink', value: 'pink' },
]

const defaultTriggerProps = { 'aria-label': 'Color' } as const

/**
 * Most basic Example
 */
export const Simple: Story = {
  args: {
    placeholder: 'Pick a color...',
    options: defaultOptions,
    triggerProps: defaultTriggerProps,
  },
}

/**
 * If you include a `null` value within `options`, it will be used to render the default within the list.
 */
export const WithNullValue: Story = {
  args: {
    options: [{ label: 'Please select...', value: null }, ...defaultOptions],
    triggerProps: defaultTriggerProps,
  },
}

/**
 * Default selected value (uncontrolled)
 */
export const WithDefaultValue: Story = {
  args: {
    defaultValue: 'blue',
    options: defaultOptions,
    triggerProps: defaultTriggerProps,
  },
}

/**
 * A clearable select allows the user to reset the value
 */
export const Clearable: Story = {
  render: () => {
    const [value, setValue] = useState<string | null>('blue')
    return (
      <Select
        placeholder="Pick a color..."
        options={defaultOptions}
        value={value}
        onValueChange={setValue}
        onClear={() => setValue(null)}
        clearable
        triggerProps={defaultTriggerProps}
      />
    )
  },
}

export const Multiple: Story = {
  args: {
    multiple: true,
    placeholder: 'Please choose...',
    options: defaultOptions,
    triggerProps: defaultTriggerProps,
  },
}
