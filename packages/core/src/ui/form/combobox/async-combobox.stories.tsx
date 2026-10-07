import { useState } from 'react'

import { delay } from 'es-toolkit'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import type { ComboboxOption } from './types.js'

import { hotelOptions } from '../__fixtures__/rich-options.js'
import { AsyncCombobox } from './async-combobox.js'
import { typeQuery } from './combobox.story-fixtures.js'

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

async function simulateSearch(
  query: string,
  signal: AbortSignal,
  ms = 500,
  options: readonly ComboboxOption<string>[] = allCountries,
) {
  await delay(ms, { signal })
  const lower = query.toLowerCase()
  return options.filter((c) => c.label.toLowerCase().includes(lower))
}

async function simulateResolve(values: string[], signal: AbortSignal) {
  await delay(1500, { signal })
  return allCountries.filter((c) => values.includes(c.value))
}

const searchHotels = (query: string, signal: AbortSignal) =>
  simulateSearch(query, signal, 300, hotelOptions)

const slowSearch = (query: string, signal: AbortSignal) =>
  simulateSearch(query, signal, 2000)

const search = fn(simulateSearch)

type Queries = ReturnType<typeof within>

const expectOption = (body: Queries, name: string) =>
  waitFor(
    () => {
      expect(body.getByRole('listbox')).not.toHaveAttribute('aria-busy')
      expect(body.getByRole('option', { name })).toBeInTheDocument()
    },
    { timeout: 3000 },
  )

const expectPristine = (body: Queries) =>
  waitFor(() => {
    expect(body.getByText('Start typing to search')).toBeInTheDocument()
    expect(body.queryByRole('option')).not.toBeInTheDocument()
  })

/**
 * Async combobox that loads options from an async search function.
 * Supports debouncing, abort signals, and initial value resolution.
 */
const meta = preview.meta({
  title: 'UI/Form/AsyncCombobox',
  component: AsyncCombobox,
  parameters: {
    a11y: { test: 'error' },
  },
  beforeEach: () => {
    search.mockClear()
  },
})

/**
 * Basic async search; clearing the input or closing the popup drops results
 */
export const Simple = meta.story({
  render: () => (
    <AsyncCombobox<string>
      placeholder="Search countries…"
      search={search}
      onValueChange={fn()}
      debounce={300}
    />
  ),
  play: async ({ canvasElement }) => {
    const { input, body } = await typeQuery(canvasElement, 'ger')
    await expectOption(body, 'Germany')

    await userEvent.clear(input)
    await expectPristine(body)

    await userEvent.type(input, 'ger')
    await expectOption(body, 'Germany')
    await userEvent.click(canvasElement.ownerDocument.body)
    await waitFor(() => {
      expect(input).toHaveValue('')
    })
    await userEvent.click(input)
    await expectPristine(body)

    expect(search).not.toHaveBeenCalledWith('', expect.anything())
  },
})

/**
 * Initial value resolved via `resolve`: selected at once with a "Loading…" placeholder until the label arrives; clearing drops it from the list
 */
export const WithInitialValue = meta.story({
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
    const input = canvas.getByRole('combobox')

    await expect(input).toHaveValue('')
    await expect(input).toHaveAttribute('placeholder', 'Loading…')
    await expect(canvas.getByRole('button', { name: 'Clear' })).toBeVisible()

    await waitFor(() => expect(input).toHaveValue('Germany'), {
      timeout: 3000,
    })
    await expect(input).toHaveAttribute('placeholder', 'Search countries…')

    await userEvent.click(canvas.getByRole('button', { name: 'Clear' }))
    await userEvent.click(input)
    await expectPristine(within(canvasElement.ownerDocument.body))
  },
})

/**
 * Multi-select with initial values: chips show at once ("Loading…" until resolved), and a picked result gets its chip immediately
 */
export const MultiSelect = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string[]>(['us', 'de'])
    return (
      <AsyncCombobox<string, true>
        placeholder="Search countries…"
        search={search}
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
    const body = within(canvasElement.ownerDocument.body)

    await expect(canvas.getAllByText('Loading…')).toHaveLength(2)

    await waitFor(
      () => {
        expect(canvas.getByText('United States')).toBeInTheDocument()
        expect(canvas.getByText('Germany')).toBeInTheDocument()
      },
      { timeout: 3000 },
    )

    await typeQuery(canvasElement, 'jap')
    await waitFor(() =>
      expect(search).toHaveBeenLastCalledWith('jap', expect.anything()),
    )
    await search.mock.results.at(-1)?.value
    await expectOption(body, 'Japan')
    await userEvent.click(body.getByRole('option', { name: 'Japan' }))
    await waitFor(() => {
      expect(body.queryByRole('listbox')).not.toBeInTheDocument()
    })

    await expect(canvas.getByText('Japan')).toBeInTheDocument()
    await expect(canvas.queryByText('Loading…')).not.toBeInTheDocument()
  },
})

/**
 * Shows "Searching…" indicator until the results arrive
 */
export const LoadingState = meta.story({
  render: () => (
    <AsyncCombobox<string>
      placeholder="Search countries…"
      search={slowSearch}
      debounce={100}
    />
  ),
  play: async ({ canvasElement }) => {
    const { body } = await typeQuery(canvasElement, 'uni')

    await waitFor(
      () => {
        expect(body.getByText('Searching…')).toBeInTheDocument()
      },
      { timeout: 3000 },
    )
    await expectOption(body, 'United States')
  },
})

/**
 * `minChars={0}` loads the unfiltered list as soon as the popup opens
 */
export const InitialList = meta.story({
  render: () => (
    <AsyncCombobox<string>
      placeholder="Pick a country…"
      search={simulateSearch}
      minChars={0}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('combobox'))
    await expectOption(within(canvasElement.ownerDocument.body), 'Germany')
  },
})

/**
 * With minimum character threshold
 */
export const MinChars = meta.story({
  render: () => (
    <AsyncCombobox<string>
      placeholder="Type at least 2 characters…"
      search={simulateSearch}
      minChars={2}
      debounce={200}
    />
  ),
})

/**
 * Rich results with a description line and a thumbnail
 */
export const RichResults = meta.story({
  render: () => (
    <AsyncCombobox<string>
      placeholder="Search hotels…"
      search={searchHotels}
      minChars={0}
      inputProps={{ 'aria-label': 'Hotel' }}
    />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('combobox'))
    const body = within(canvasElement.ownerDocument.body)
    const option = await body.findByRole(
      'option',
      { name: /Elounda Bay/u },
      { timeout: 3000 },
    )
    await expect(body.getByRole('listbox')).not.toHaveAttribute('aria-busy')
    await expect(
      within(option).getByText('Elounda, Crete · 86 rooms'),
    ).toBeVisible()
    await expect(option.querySelector('img')).not.toBeNull()
  },
})

/**
 * A value `resolve` does not return shows its raw value once resolving settles, instead of staying "Loading…"
 */
export const UnknownValue = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string[]>(['de', 'atlantis'])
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
        expect(canvas.getByText('Germany')).toBeInTheDocument()
        expect(canvas.getByText('atlantis')).toBeInTheDocument()
      },
      { timeout: 3000 },
    )
    await expect(canvas.queryByText('Loading…')).not.toBeInTheDocument()
  },
})
