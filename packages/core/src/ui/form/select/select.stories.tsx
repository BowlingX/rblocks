import { useState } from 'react'

import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import type { SelectOption, SelectOptions } from './select.js'

import {
  colorOptions as sharedColorOptions,
  groupedColorOptions,
} from '../__fixtures__/color-options.js'
import { Select } from './select.js'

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

const defaultOptions: SelectOption<string>[] = sharedColorOptions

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
  render: function Render() {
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

const groupedOptions: SelectOptions<string>[] = groupedColorOptions

/**
 * Grouped options
 */
export const Grouped: Story = {
  args: {
    placeholder: 'Pick a color...',
    options: groupedOptions,
    triggerProps: defaultTriggerProps,
  },
  parameters: {
    a11y: { test: 'todo' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    const trigger = canvas.getByRole('combobox')
    await userEvent.click(trigger)

    let blueOption!: HTMLElement
    await waitFor(() => {
      expect(body.getByText('Warm')).toBeInTheDocument()
      expect(body.getByText('Cool')).toBeInTheDocument()
      blueOption = body.getByRole('option', { name: 'Blue' })
    })
    await userEvent.click(blueOption)

    await waitFor(() => {
      expect(trigger).toHaveTextContent('Blue')
    })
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

/**
 * Readonly select — shows a value but prevents interaction
 */
export const Readonly: Story = {
  args: {
    options: defaultOptions,
    value: 'blue',
    readOnly: true,
    triggerProps: defaultTriggerProps,
  },
}
