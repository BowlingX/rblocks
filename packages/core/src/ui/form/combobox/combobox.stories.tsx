import { useState } from 'react'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Field } from '#ui/form/field'

import type { ComboboxOption, ComboboxOptions } from './types.js'

import {
  colorOptions as sharedColorOptions,
  groupedColorOptions,
} from '../__fixtures__/color-options.js'
import { Combobox } from './combobox.js'

/**
 * A combobox component with search, single/multi select, groups, and clearable support.
 */
const meta = preview.meta({
  title: 'UI/Form/Combobox',
  component: Combobox,
  parameters: {
    a11y: { test: 'error' },
  },
})

const colorOptions: ComboboxOption<string>[] = sharedColorOptions

const inputLabel = { 'aria-label': 'Color' } as const

/**
 * Basic single-select combobox with search filtering
 */
export const Simple = meta.story({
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
})

/**
 * Uncontrolled single-select with a default value
 */
export const Uncontrolled = meta.story({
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
})

/**
 * Multi-select with chip display
 */
export const MultiSelect = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string[]>(['red', 'blue'])
    return (
      <Combobox<string, true>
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
})

/**
 * Clearable single-select
 */
export const Clearable = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string | null>('blue')
    return (
      <Combobox<string>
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
})

const groupedOptions: ComboboxOptions<string>[] = groupedColorOptions

/**
 * Grouped options with searchable items
 */
export const Grouped = meta.story({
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
})

/**
 * Search filtering — only matching items appear
 */
export const Filtering = meta.story({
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
})

/**
 * Empty state when no results match the query
 */
export const NoResults = meta.story({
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
})

const expectChips = (canvas: ReturnType<typeof within>, ...present: string[]) =>
  waitFor(() => {
    for (const label of ['Red', 'Blue', 'Green']) {
      if (present.includes(label)) {
        expect(canvas.getByText(label)).toBeInTheDocument()
      } else {
        expect(canvas.queryByText(label)).not.toBeInTheDocument()
      }
    }
  })

/**
 * Multi-select chip removal: the chip's remove button, then Backspace on an empty input removes the last chip
 */
export const MultiSelectChipRemoval = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string[]>(['red', 'blue', 'green'])
    return (
      <Combobox<string, true>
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
    await expectChips(canvas, 'Red', 'Blue', 'Green')

    const removeButtons = canvas.getAllByRole('button', { name: 'Remove' })
    await userEvent.click(removeButtons[0]!)
    await expectChips(canvas, 'Blue', 'Green')

    await userEvent.click(canvas.getByRole('combobox'))
    await userEvent.keyboard('{Backspace}')
    await expectChips(canvas, 'Blue')

    await userEvent.keyboard('{Backspace}')
    await expectChips(canvas)
  },
})

function Tags({ initial }: { initial: string[] }) {
  const [value, setValue] = useState(initial)
  return (
    <Combobox<string, true>
      placeholder="Add tags…"
      options={value.map((tag) => ({ value: tag, label: tag }))}
      value={value}
      onValueChange={setValue}
      multiple
      creatable
      emptyMessage={null}
      inputProps={inputLabel}
    />
  )
}

/**
 * Creatable multi-select — typing a value that matches no option offers an
 * "Add …" entry that commits the typed text as a new value (e.g. tag input)
 */
export const Creatable = meta.story({
  render: () => <Tags initial={['red']} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    const input = canvas.getByRole('combobox')
    await userEvent.click(input)
    await userEvent.type(input, 'sunset')

    const addOption = await body.findByRole('option', { name: 'Add "sunset"' })
    await userEvent.click(addOption)

    await waitFor(() => {
      expect(canvas.getByText('sunset')).toBeInTheDocument()
      expect(canvas.getAllByRole('button', { name: 'Remove' })).toHaveLength(2)
    })

    await userEvent.type(input, 'red')
    await waitFor(() => {
      expect(body.getByRole('option', { name: 'red' })).toBeInTheDocument()
      expect(
        body.queryByRole('option', { name: 'Add "red"' }),
      ).not.toBeInTheDocument()
    })
  },
})

/**
 * Creatable without options or an empty message: the popup stays hidden until typing offers an "Add …" entry, and keeps that entry while it closes
 */
export const CreatableEmpty = meta.story({
  render: () => <Tags initial={[]} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    const input = canvas.getByRole('combobox')
    await userEvent.click(input)
    await expect(input).toHaveAttribute('aria-expanded', 'true')
    const popup = body.getByRole('listbox', { hidden: true }).parentElement
    await expect(popup).toHaveStyle({ display: 'none' })

    await userEvent.type(input, 'sun')
    await expect(
      await body.findByRole('option', { name: 'Add "sun"' }),
    ).toBeVisible()

    await userEvent.click(canvasElement.ownerDocument.body)
    await expect(input).toHaveValue('')
    await expect(popup).not.toHaveStyle({ display: 'none' })
    await expect(popup).toHaveTextContent('Add "sun"')
  },
})

/**
 * Combobox inside a Field — the Field label provides the accessible name
 */
export const WithField = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string | null>(null)
    return (
      <Field label="Favorite Color">
        <Combobox<string>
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
})

/**
 * Disabled state
 */
export const Disabled = meta.story({
  args: {
    placeholder: 'Disabled…',
    options: colorOptions,
    disabled: true,
    onValueChange: fn(),
  },
})

/**
 * Readonly combobox — shows a value but prevents interaction
 */
export const Readonly = meta.story({
  args: {
    options: colorOptions,
    value: 'blue',
    readOnly: true,
    onValueChange: fn(),
    inputProps: inputLabel,
  },
})
