import { useState } from 'react'

import { Monitor, Smartphone, Tablet } from 'lucide-react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import {
  colorOptions as sharedColorOptions,
  groupedColorOptions,
} from '../__fixtures__/color-options.js'
import { Select, type SelectOption, type SelectOptions } from './select.js'

/**
 * A select component, intended for simple values
 */
const meta = preview.meta({
  title: 'UI/Form/Select',
  component: Select,
  parameters: {
    a11y: { test: 'error' },
  },
})

const defaultOptions: SelectOption<string>[] = sharedColorOptions

const defaultTriggerProps = { 'aria-label': 'Color' } as const

/**
 * Most basic Example
 */
export const Simple = meta.story({
  args: {
    placeholder: 'Pick a color...',
    options: defaultOptions,
    triggerProps: defaultTriggerProps,
  },
})

/**
 * If you include a `null` value within `options`, it will be used to render the default within the list.
 */
export const WithNullValue = meta.story({
  args: {
    options: [{ label: 'Please select...', value: null }, ...defaultOptions],
    triggerProps: defaultTriggerProps,
  },
})

/**
 * Falsy values like `0` select like any other value; disabled options cannot be picked.
 */
export const FalsyAndDisabledOptions = meta.story({
  args: {
    defaultValue: 0,
    options: [
      { label: 'None', value: 0 },
      { label: 'One', value: 1 },
      { label: 'Two', value: 2, disabled: true },
    ],
    triggerProps: { 'aria-label': 'Count' },
  },
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('combobox')
    await expect(trigger).toHaveTextContent('None')

    await userEvent.click(trigger)
    const body = within(canvasElement.ownerDocument.body)
    await expect(
      await body.findByRole('option', { name: 'Two' }),
    ).toHaveAttribute('aria-disabled', 'true')
  },
})

/**
 * Default selected value (uncontrolled)
 */
export const WithDefaultValue = meta.story({
  args: {
    defaultValue: 'blue',
    options: defaultOptions,
    triggerProps: defaultTriggerProps,
  },
})

/**
 * A clearable select allows the user to reset the value
 */
export const Clearable = meta.story({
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
})

const groupedOptions: SelectOptions<string>[] = groupedColorOptions

/**
 * Grouped options
 */
export const Grouped = meta.story({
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
})

export const Multiple = meta.story({
  args: {
    multiple: true,
    placeholder: 'Please choose...',
    options: defaultOptions,
    triggerProps: defaultTriggerProps,
  },
})

const iconOptions: SelectOption<string>[] = [
  {
    value: 'desktop',
    label: (
      <>
        <Monitor />
        Desktop
      </>
    ),
  },
  {
    value: 'tablet',
    label: (
      <>
        <Tablet />
        Tablet
      </>
    ),
  },
  {
    value: 'phone',
    label: (
      <>
        <Smartphone />
        Phone
      </>
    ),
  },
]

/**
 * An option label may start with an icon, which takes the size and colour of the label text.
 */
export const WithIcons = meta.story({
  args: {
    defaultValue: 'desktop',
    options: iconOptions,
    triggerProps: { 'aria-label': 'Device' },
  },
})

/**
 * Readonly select — shows a value but prevents interaction
 */
export const Readonly = meta.story({
  args: {
    options: defaultOptions,
    value: 'blue',
    readOnly: true,
    triggerProps: defaultTriggerProps,
  },
})
