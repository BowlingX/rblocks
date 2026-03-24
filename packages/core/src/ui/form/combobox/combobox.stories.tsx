import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { Field } from '#ui/form/field'
import type { ComboboxOption, ComboboxOptions } from './combobox'
import { Combobox } from './combobox'

/**
 * A combobox component with search, single/multi select, groups, and clearable support.
 */
const meta: Meta<typeof Combobox> = {
  title: 'UI/Form/Combobox',
  component: Combobox,
  parameters: {
    a11y: { test: 'error' },
  },
}

export default meta

type Story = StoryObj<typeof Combobox>

const colorOptions: ComboboxOption<string>[] = [
  { value: 'red', label: 'Red' },
  { value: 'blue', label: 'Blue' },
  { value: 'green', label: 'Green' },
  { value: 'yellow', label: 'Yellow' },
  { value: 'purple', label: 'Purple' },
  { value: 'orange', label: 'Orange' },
  { value: 'pink', label: 'Pink' },
]

const inputLabel = { 'aria-label': 'Color' } as const

/**
 * Basic single-select combobox with search filtering
 */
export const Simple: Story = {
  args: {
    placeholder: 'Search colors…',
    options: colorOptions,
    onValueChange: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    const input = canvas.getByRole('combobox')
    await userEvent.click(input)
    await userEvent.type(input, 'blu')

    await waitFor(() => {
      const blueOption = body.getByRole('option', { name: 'Blue' })
      expect(blueOption).toBeInTheDocument()
    })

    const blueOption = body.getByRole('option', { name: 'Blue' })
    await userEvent.click(blueOption)

    await waitFor(() => {
      expect(input).toHaveValue('Blue')
    })
  },
}

/**
 * Uncontrolled single-select with a default value
 */
export const Uncontrolled: Story = {
  args: {
    placeholder: 'Search colors…',
    options: colorOptions,
    defaultValue: 'green',
    onValueChange: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    const input = canvas.getByRole('combobox')

    await waitFor(() => {
      expect(input).toHaveValue('Green')
    })

    await userEvent.click(input)
    await userEvent.clear(input)
    await userEvent.type(input, 'red')

    await waitFor(() => {
      expect(body.getByRole('option', { name: 'Red' })).toBeInTheDocument()
    })

    await userEvent.click(body.getByRole('option', { name: 'Red' }))

    await waitFor(() => {
      expect(input).toHaveValue('Red')
    })
  },
}

/**
 * Multi-select with chip display
 */
export const MultiSelect: Story = {
  render: function Render() {
    const [value, setValue] = useState<string[]>(['red', 'blue'])
    return (
      <Combobox<ComboboxOption<string>, true>
        placeholder="Search colors…"
        options={colorOptions}
        value={value}
        onValueChange={setValue}
        multiple
        inputProps={inputLabel}
      />
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => {
      expect(canvas.getByText('Red')).toBeInTheDocument()
      expect(canvas.getByText('Blue')).toBeInTheDocument()
    })
  },
}

/**
 * Clearable single-select
 */
export const Clearable: Story = {
  render: function Render() {
    const [value, setValue] = useState<string | null>('blue')
    return (
      <Combobox<ComboboxOption<string>>
        placeholder="Search colors…"
        options={colorOptions}
        value={value}
        onValueChange={setValue}
        onClear={() => setValue(null)}
        clearable
      />
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => {
      expect(canvas.getByRole('combobox')).toHaveValue('Blue')
    })

    const clearButton = canvas.getByRole('button', { name: 'Clear' })
    await userEvent.click(clearButton)

    await waitFor(() => {
      expect(canvas.getByRole('combobox')).toHaveValue('')
    })
  },
}

const groupedOptions: ComboboxOptions<string>[] = [
  {
    groupLabel: 'Warm',
    options: [
      { value: 'red', label: 'Red' },
      { value: 'orange', label: 'Orange' },
      { value: 'yellow', label: 'Yellow' },
    ],
  },
  {
    groupLabel: 'Cool',
    options: [
      { value: 'blue', label: 'Blue' },
      { value: 'green', label: 'Green' },
      { value: 'purple', label: 'Purple' },
    ],
  },
]

/**
 * Grouped options with searchable items
 */
export const Grouped: Story = {
  args: {
    placeholder: 'Search colors…',
    options: groupedOptions,
    onValueChange: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    const input = canvas.getByRole('combobox')
    await userEvent.click(input)

    await waitFor(() => {
      expect(body.getByText('Warm')).toBeInTheDocument()
      expect(body.getByText('Cool')).toBeInTheDocument()
    })

    await userEvent.type(input, 'blu')

    await waitFor(() => {
      const options = body.getAllByRole('option')
      expect(options).toHaveLength(1)
      expect(body.getByRole('option', { name: 'Blue' })).toBeInTheDocument()
    })
  },
}

/**
 * Search filtering — only matching items appear
 */
export const Filtering: Story = {
  args: {
    placeholder: 'Type to filter…',
    options: colorOptions,
    onValueChange: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    const input = canvas.getByRole('combobox')
    await userEvent.click(input)
    await userEvent.type(input, 'pur')

    await waitFor(() => {
      const options = body.getAllByRole('option')
      expect(options).toHaveLength(1)
      expect(body.getByRole('option', { name: 'Purple' })).toBeInTheDocument()
    })
  },
}

/**
 * Empty state when no results match the query
 */
export const NoResults: Story = {
  args: {
    placeholder: 'Type to search…',
    options: colorOptions,
    onValueChange: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    const input = canvas.getByRole('combobox')
    await userEvent.click(input)
    await userEvent.type(input, 'xyz')

    await waitFor(() => {
      expect(body.getByText('No results')).toBeInTheDocument()
    })
  },
}

/**
 * Multi-select with chip removal via click
 */
export const MultiSelectChipRemoval: Story = {
  render: function Render() {
    const [value, setValue] = useState<string[]>(['red', 'blue', 'green'])
    return (
      <Combobox<ComboboxOption<string>, true>
        placeholder="Search colors…"
        options={colorOptions}
        value={value}
        onValueChange={setValue}
        multiple
        inputProps={inputLabel}
      />
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => {
      expect(canvas.getByText('Red')).toBeInTheDocument()
      expect(canvas.getByText('Blue')).toBeInTheDocument()
      expect(canvas.getByText('Green')).toBeInTheDocument()
    })

    const removeButtons = canvas.getAllByRole('button', { name: 'Remove' })
    await userEvent.click(removeButtons[0]!)

    await waitFor(() => {
      expect(canvas.queryByText('Red')).not.toBeInTheDocument()
      expect(canvas.getByText('Blue')).toBeInTheDocument()
      expect(canvas.getByText('Green')).toBeInTheDocument()
    })
  },
}

/**
 * Multi-select backspace removal — pressing Backspace with an empty input removes the last chip
 */
export const MultiSelectBackspace: Story = {
  render: function Render() {
    const [value, setValue] = useState<string[]>(['red', 'blue', 'green'])
    return (
      <Combobox<ComboboxOption<string>, true>
        placeholder="Search colors…"
        options={colorOptions}
        value={value}
        onValueChange={setValue}
        multiple
        inputProps={inputLabel}
      />
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => {
      expect(canvas.getByText('Red')).toBeInTheDocument()
      expect(canvas.getByText('Blue')).toBeInTheDocument()
      expect(canvas.getByText('Green')).toBeInTheDocument()
    })

    const input = canvas.getByRole('combobox')
    await userEvent.click(input)
    await userEvent.keyboard('{Backspace}')

    await waitFor(() => {
      expect(canvas.getByText('Red')).toBeInTheDocument()
      expect(canvas.getByText('Blue')).toBeInTheDocument()
      expect(canvas.queryByText('Green')).not.toBeInTheDocument()
    })

    await userEvent.keyboard('{Backspace}')

    await waitFor(() => {
      expect(canvas.getByText('Red')).toBeInTheDocument()
      expect(canvas.queryByText('Blue')).not.toBeInTheDocument()
    })
  },
}

/**
 * Combobox inside a Field — the Field label provides the accessible name
 */
export const WithField: Story = {
  render: function Render() {
    const [value, setValue] = useState<string | null>(null)
    return (
      <Field label="Favorite Color">
        <Combobox<ComboboxOption<string>>
          placeholder="Search colors…"
          options={colorOptions}
          value={value}
          onValueChange={setValue}
          clearable
          onClear={() => setValue(null)}
        />
      </Field>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => {
      expect(canvas.getByText('Favorite Color')).toBeInTheDocument()
    })

    const input = canvas.getByRole('combobox')
    await userEvent.click(input)
    await userEvent.type(input, 'gre')

    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => {
      expect(body.getByRole('option', { name: 'Green' })).toBeInTheDocument()
    })

    await userEvent.click(body.getByRole('option', { name: 'Green' }))

    await waitFor(() => {
      expect(input).toHaveValue('Green')
    })
  },
}

/**
 * Disabled state
 */
export const Disabled: Story = {
  args: {
    placeholder: 'Disabled…',
    options: colorOptions,
    disabled: true,
    onValueChange: fn(),
  },
}
