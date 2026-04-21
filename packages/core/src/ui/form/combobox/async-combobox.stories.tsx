import { useState } from 'react'

import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { ComboboxOption, ComboboxOptions } from './combobox.js'

import { AsyncCombobox } from './async-combobox.js'

const allCountries: ComboboxOption<string>[] = [
  { value: 'us', label: 'United States' },
  { value: 'gb', label: 'United Kingdom' },
  { value: 'de', label: 'Germany' },
  { value: 'fr', label: 'France' },
  { value: 'jp', label: 'Japan' },
  { value: 'ca', label: 'Canada' },
  { value: 'au', label: 'Australia' },
  { value: 'br', label: 'Brazil' },
  { value: 'in', label: 'India' },
  { value: 'mx', label: 'Mexico' },
  { value: 'it', label: 'Italy' },
  { value: 'es', label: 'Spain' },
  { value: 'kr', label: 'South Korea' },
  { value: 'nl', label: 'Netherlands' },
  { value: 'se', label: 'Sweden' },
]

function simulateSearch(
  query: string,
  signal: AbortSignal,
): Promise<ComboboxOptions<string>[]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (signal.aborted) {
        reject(new DOMException('Aborted', 'AbortError'))
        return
      }
      const lower = query.toLowerCase()
      resolve(allCountries.filter((c) => c.label.toLowerCase().includes(lower)))
    }, 500)

    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })
}

function simulateResolve(
  values: string[],
  signal: AbortSignal,
): Promise<ComboboxOption<string>[]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (signal.aborted) {
        reject(new DOMException('Aborted', 'AbortError'))
        return
      }
      resolve(allCountries.filter((c) => values.includes(c.value)))
    }, 200)

    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })
}

/**
 * Async combobox that loads options from an async search function.
 * Supports debouncing, abort signals, and initial value resolution.
 */
const meta: Meta<typeof AsyncCombobox> = {
  title: 'UI/Form/AsyncCombobox',
  component: AsyncCombobox,
  parameters: {
    a11y: { test: 'error' },
  },
}

export default meta

type Story = StoryObj<typeof AsyncCombobox>

/**
 * Basic async search — type to search countries
 */
export const Simple: Story = {
  render: () => {
    const onChange = fn()
    return (
      <AsyncCombobox<string>
        placeholder="Search countries…"
        search={simulateSearch}
        onValueChange={onChange}
        debounce={300}
      />
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    const input = canvas.getByRole('combobox')
    await userEvent.click(input)
    await userEvent.type(input, 'ger')

    await waitFor(
      () => {
        expect(
          body.getByRole('option', { name: 'Germany' }),
        ).toBeInTheDocument()
      },
      { timeout: 3000 },
    )
  },
}

/**
 * Async search with initial value resolved from the resolve function
 */
export const WithInitialValue: Story = {
  render: function Render() {
    const [value, setValue] = useState<string | null>('de')
    return (
      <AsyncCombobox<string>
        placeholder="Search countries…"
        search={simulateSearch}
        resolve={simulateResolve}
        value={value}
        onValueChange={setValue}
        clearable
        onClear={() => setValue(null)}
      />
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(
      () => {
        expect(canvas.getByRole('combobox')).toHaveValue('Germany')
      },
      { timeout: 3000 },
    )
  },
}

/**
 * Multi-select async search with resolved initial values
 */
export const MultiSelect: Story = {
  render: function Render() {
    const [value, setValue] = useState<string[]>(['us', 'de'])
    return (
      <AsyncCombobox<string, true>
        placeholder="Search countries…"
        search={simulateSearch}
        resolve={simulateResolve}
        value={value}
        onValueChange={setValue}
        multiple
        inputProps={{ 'aria-label': 'Countries' }}
      />
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(
      () => {
        expect(canvas.getByText('United States')).toBeInTheDocument()
        expect(canvas.getByText('Germany')).toBeInTheDocument()
      },
      { timeout: 3000 },
    )
  },
}

/**
 * Shows "Searching…" indicator while loading
 */
export const LoadingState: Story = {
  render: () => {
    const slowSearch = (query: string, signal: AbortSignal) =>
      new Promise<ComboboxOptions<string>[]>((resolve, reject) => {
        const timer = setTimeout(() => {
          if (signal.aborted) {
            reject(new DOMException('Aborted', 'AbortError'))
            return
          }
          const lower = query.toLowerCase()
          resolve(
            allCountries.filter((c) => c.label.toLowerCase().includes(lower)),
          )
        }, 2000)

        signal.addEventListener('abort', () => {
          clearTimeout(timer)
          reject(new DOMException('Aborted', 'AbortError'))
        })
      })

    return (
      <AsyncCombobox<string>
        placeholder="Search countries…"
        search={slowSearch}
        debounce={100}
      />
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    const input = canvas.getByRole('combobox')
    await userEvent.click(input)
    await userEvent.type(input, 'uni')

    await waitFor(
      () => {
        expect(body.getByText('Searching…')).toBeInTheDocument()
      },
      { timeout: 3000 },
    )
  },
}

/**
 * With minimum character threshold
 */
export const MinChars: Story = {
  render: () => (
    <AsyncCombobox<string>
      placeholder="Type at least 2 characters…"
      search={simulateSearch}
      minChars={2}
      debounce={200}
    />
  ),
}
