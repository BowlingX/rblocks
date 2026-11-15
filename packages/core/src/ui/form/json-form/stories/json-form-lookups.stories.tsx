import { useEffect, useMemo, useState } from 'react'

import { delay } from 'es-toolkit'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import * as z from 'zod'

import preview from '#.storybook/preview'
import { createLocalLookupTransport, createLookupRegistry } from '#cms/lookups'
import {
  createCustomField,
  defineComponent,
  defineLookup,
  defineLookupResolver,
  defineResolverInput,
  field,
  flattenLookupTree,
  type LookupOption,
} from '#schema'
import {
  lookupValueKey,
  matchLookupOptions,
  pickLookupOptions,
} from '#schema/lookup-options.js'
import { hotelOptions } from '#ui/form/__fixtures__/rich-options.js'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import {
  type CustomControlProps,
  CustomControlProvider,
  defineCustomControls,
  ExternalDataProvider,
  JsonForm,
  LookupProvider,
} from '../json-form.js'

interface Product {
  sku: string
  size: string
}

const hotels = defineLookup({ name: 'hotels', value: z.string() })
const seasons = defineLookup({
  name: 'seasons',
  value: z.string(),
  mode: 'list',
})
const rooms = defineLookup({
  name: 'rooms',
  value: z.number().int(),
  mode: 'tree',
})
const perks = defineLookup({ name: 'perks', value: z.string(), mode: 'tree' })
const products = defineLookup({
  name: 'products',
  value: z.object({ sku: z.string(), size: z.string() }),
})

const seasonOptions = [
  { value: 'low', label: 'Low season', description: 'November to March' },
  { value: 'shoulder', label: 'Shoulder season', description: 'April to June' },
  { value: 'high', label: 'High season', description: 'July and August' },
  { value: 'peak', label: 'Peak', description: 'Christmas week' },
]

const roomTree = [
  {
    value: 1,
    label: 'Rooms',
    selectable: false,
    children: [
      { value: 11, label: 'Deluxe sea view' },
      { value: 12, label: 'Superior garden' },
    ],
  },
  {
    value: 2,
    label: 'Suites',
    selectable: false,
    children: [
      { value: 21, label: 'Caldera suite' },
      { value: 22, label: 'Honeymoon suite' },
    ],
  },
]

interface PerkCategory {
  id: string
  title: string
  items?: PerkCategory[]
}

const perkCategories: PerkCategory[] = [
  {
    id: 'dining',
    title: 'Dining',
    items: [
      { id: 'dining.breakfast', title: 'Breakfast' },
      { id: 'dining.half-board', title: 'Half board' },
    ],
  },
  {
    id: 'wellness',
    title: 'Wellness',
    items: [{ id: 'wellness.spa', title: 'Spa credit' }],
  },
]

const productOptions: LookupOption<Product>[] = [
  { value: { sku: 'linen', size: 'M' }, label: 'Linen shirt · M' },
  { value: { sku: 'linen', size: 'L' }, label: 'Linen shirt · L' },
]

const transport = fn(
  createLocalLookupTransport(
    createLookupRegistry([
      defineLookupResolver(hotels, {
        search: async (query, { signal, limit }) => {
          await delay(150, { signal })
          return matchLookupOptions(hotelOptions, query, 'search').slice(
            0,
            limit,
          )
        },
        resolve: async (values, { signal }) => {
          await delay(150, { signal })
          return pickLookupOptions(hotelOptions, values)
        },
      }),
      defineLookupResolver(seasons, {
        list: async ({ signal }) => {
          await delay(150, { signal })
          return seasonOptions
        },
      }),
      defineLookupResolver(rooms, {
        list: async ({ signal }) => {
          await delay(150, { signal })
          return flattenLookupTree(roomTree)
        },
      }),
      defineLookupResolver(perks, {
        list: async () =>
          flattenLookupTree(perkCategories, {
            children: (node) => node.items,
            option: (node) => ({
              value: node.id,
              label: node.title,
              selectable: !node.items,
            }),
          }),
      }),
      defineLookupResolver(products, {
        search: async (query) =>
          matchLookupOptions(productOptions, query, 'search'),
        resolve: async (values) => pickLookupOptions(productOptions, values),
      }),
    ]),
  ),
)

const changed = fn()

function ProductPicker({
  id,
  value,
  onChange,
  lookup,
}: CustomControlProps<Product>) {
  const [options, setOptions] = useState<readonly LookupOption<Product>[]>([])
  useEffect(() => {
    const controller = new AbortController()
    lookup?.search('', controller.signal).then(setOptions, () => {})
    return () => controller.abort()
  }, [lookup])
  return (
    <div id={id} role="radiogroup" aria-label="Product">
      {options.map((option) => (
        <label key={lookupValueKey(option.value)}>
          <input
            type="radio"
            name={id}
            checked={
              value !== undefined &&
              lookupValueKey(value) === lookupValueKey(option.value)
            }
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}

const controls = defineCustomControls({ productPicker: ProductPicker })
const customField = createCustomField<typeof controls>()

function LookupForm<T>({
  props,
  initial,
}: {
  props: z.ZodObject<z.ZodRawShape>
  initial: T
}) {
  const form = useMemo(
    () =>
      componentSchemaToFormSchemaProps(
        defineComponent({ type: 'lookups', props }),
      ),
    [props],
  )
  const [formData, setFormData] = useState(initial)
  return (
    <LookupProvider transport={transport}>
      <CustomControlProvider controls={controls}>
        <JsonForm
          schema={form.jsonSchema}
          uiSchema={form.uiSchema}
          validator={form.validator}
          formData={formData}
          onChange={(data) => {
            changed(data.formData)
            setFormData(data.formData as T)
          }}
        />
      </CustomControlProvider>
    </LookupProvider>
  )
}

const lastChange = () => changed.mock.lastCall?.[0] as Record<string, unknown>

/** An option of a list that is not refreshing; a refreshing list ignores pointer events. */
function settledOption(body: ReturnType<typeof within>, name: RegExp) {
  return waitFor(
    () => {
      const option = body.getByRole('option', { name })
      expect(option.closest('[aria-busy]')).toBeNull()
      return option
    },
    { timeout: 3000 },
  )
}

/**
 * Lookup fields pick values from a catalog: the form stores the value, the
 * lookup supplies labels, descriptions and thumbnails.
 */
const meta = preview.meta({
  title: 'UI/Form/JSONForm/Lookups',
  component: JsonForm,
  parameters: { layout: 'padded' },
  beforeEach: () => {
    transport.mockClear()
    changed.mockClear()
  },
})

const catalogProps = field.object({
  hotel: field.lookup(hotels, { label: 'Hotel' }),
  hotels: field.lookup(hotels, {
    label: 'Hotels',
    multiple: true,
    searchPrompt: 'Search by hotel or island',
  }),
  season: field.lookup(seasons, { label: 'Season' }),
})

/** Search lookups query while typing; list lookups load once and filter locally. */
export const SearchAndList = meta.story({
  render: () => (
    <LookupForm
      props={catalogProps}
      initial={{ hotel: 'elounda', hotels: [], season: 'high' }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await waitFor(() =>
      expect(canvas.getByRole('combobox', { name: 'Hotel' })).toHaveValue(
        'Adonis Elounda Bay',
      ),
    )

    const season = canvas.getByRole('combobox', { name: 'Season' })
    await waitFor(() => expect(season).toHaveValue('High season'))
    const listCalls = transport.mock.calls.length
    await userEvent.click(season)
    await body.findByRole('option', { name: /Shoulder season/u })
    await userEvent.clear(season)
    await userEvent.type(season, 'chri')
    await waitFor(() => {
      expect(body.getByRole('option', { name: /Peak/u })).toBeInTheDocument()
      expect(body.queryByRole('option', { name: /Shoulder/u })).toBeNull()
    })
    await expect(transport.mock.calls.length).toBe(listCalls)
    await userEvent.keyboard('{Escape}')

    const hotelsInput = canvas.getByRole('combobox', { name: 'Hotels' })
    await userEvent.click(hotelsInput)
    await body.findByText('Search by hotel or island')
    await userEvent.type(hotelsInput, 'calde', { delay: 300 })
    await userEvent.click(await settledOption(body, /Caldera Suites/u))
    await waitFor(() => expect(lastChange()['hotels']).toEqual(['caldera']))
  },
})

const treeProps = field.object({
  room: field.lookup(rooms, { label: 'Room category' }),
  perks: field.lookup(perks, { label: 'Perks', multiple: true }),
})

/** Tree lookups: categories cannot be picked, and values keep their type (numbers for rooms). */
export const Trees = meta.story({
  render: () => (
    <LookupForm props={treeProps} initial={{ room: 11, perks: [] }} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    const room = await canvas.findByRole('button', { name: /Room category/u })
    await waitFor(() => expect(room).toHaveTextContent('Deluxe sea view'))
    await userEvent.click(room)
    await userEvent.click(
      await body.findByRole('treeitem', { name: /Caldera suite/u }),
    )
    await waitFor(() => expect(lastChange()['room']).toBe(21))

    const picks = changed.mock.calls.length
    await userEvent.click(room)
    await userEvent.click(
      await body.findByRole('treeitem', { name: /Suites/u }),
    )
    await expect(changed.mock.calls.length).toBe(picks)
    await userEvent.keyboard('{Escape}')

    await userEvent.click(await canvas.findByRole('button', { name: /Perks/u }))
    await userEvent.click(
      await body.findByRole('checkbox', { name: 'Breakfast' }),
    )
    await userEvent.click(body.getByRole('checkbox', { name: 'Spa credit' }))
    await expect(body.queryByRole('checkbox', { name: 'Dining' })).toBeNull()
    await waitFor(() =>
      expect(lastChange()['perks']).toEqual([
        'dining.breakfast',
        'wellness.spa',
      ]),
    )
  },
})

const unionProps = field.object({
  target: field.discriminatedUnion(
    'kind',
    [
      field.object({
        kind: z.literal('hotel'),
        hotel: field.lookup(hotels, { label: 'Target hotel' }),
      }),
      field.object({
        kind: z.literal('room'),
        room: field.lookup(rooms, { label: 'Target room' }),
      }),
    ],
    { label: 'Target', discriminatorLabel: 'Kind' },
  ),
  either: field.union(
    [
      field.object({ season: field.lookup(seasons, { label: 'Season' }) }),
      field.object({ perk: field.lookup(perks, { label: 'Perk' }) }),
    ],
    { label: 'Either', optionLabels: ['By season', 'By perk'] },
  ),
})

/** A different lookup per discriminated branch, and lookups in plain union branches. */
export const Unions = meta.story({
  render: () => (
    <LookupForm
      props={unionProps}
      initial={{
        target: { kind: 'hotel', hotel: 'caldera' },
        either: { season: 'low' },
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await waitFor(() =>
      expect(
        canvas.getByRole('combobox', { name: 'Target hotel' }),
      ).toHaveValue('Adonis Caldera Suites'),
    )
    await waitFor(() =>
      expect(canvas.getByRole('combobox', { name: 'Season' })).toHaveValue(
        'Low season',
      ),
    )

    await userEvent.click(canvas.getByRole('combobox', { name: 'Kind' }))
    await userEvent.click(await body.findByRole('option', { name: 'room' }))
    await userEvent.click(
      await canvas.findByRole('button', { name: /Target room/u }),
    )
    await userEvent.click(
      await body.findByRole('treeitem', { name: /Honeymoon suite/u }),
    )
    await waitFor(() =>
      expect(lastChange()['target']).toMatchObject({ kind: 'room', room: 22 }),
    )
  },
})

const wrapperProps = field.object({
  favourite: field.lookup(hotels, { label: 'Favourite' }).nullable(),
  fixed: field.lookup(hotels, { label: 'Fixed', readonly: true }),
  legacy: field.lookup(hotels, { label: 'Legacy' }),
})

/** Nullable lookups clear to `null`, readonly ones only show their label, unknown values show the raw value. */
export const Wrappers = meta.story({
  render: () => (
    <LookupForm
      props={wrapperProps}
      initial={{ favourite: 'blue', fixed: 'palazzo', legacy: 'closed-hotel' }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByRole('combobox', { name: 'Favourite' })).toHaveValue(
        'Adonis Blue',
      )
      expect(canvas.getByRole('combobox', { name: 'Fixed' })).toHaveValue(
        'Adonis Palazzo',
      )
      expect(canvas.getByRole('combobox', { name: 'Legacy' })).toHaveValue(
        'closed-hotel',
      )
    })
    await expect(
      canvas.getByRole('combobox', { name: 'Fixed' }),
    ).toHaveAttribute('readonly')
    await expect(canvas.getAllByRole('button', { name: 'Clear' })).toHaveLength(
      1,
    )
    await userEvent.click(canvas.getByRole('button', { name: 'Clear' }))
    await waitFor(() => expect(lastChange()['favourite']).toBeNull())
  },
})

const rateInput = defineResolverInput<{ from: number }>()({
  name: 'rate',
  input: field.object({
    hotel: field.lookup(hotels, { label: 'Rate hotel' }),
    discount: field.number({ label: 'Discount', unit: '%' }),
  }),
})

const externalProps = field.object({ rate: field.external(rateInput) })

/** A lookup inside an external field's input; the resolver receives the picked value. */
export const InExternalField = meta.story({
  render: () => (
    <ExternalDataProvider
      externalData={{
        rate: {
          status: 'resolved',
          data: { from: 143 },
          error: undefined,
          input: { hotel: 'elounda', discount: 20 },
          inputKey: JSON.stringify({ hotel: 'elounda', discount: 20 }),
        },
      }}
      onRefreshField={() => {}}
      staleFields={[]}
      hasExternalFields
      onRefreshNode={() => {}}
    >
      <LookupForm
        props={externalProps}
        initial={{ rate: { hotel: 'elounda', discount: 20 } }}
      />
    </ExternalDataProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() =>
      expect(canvas.getByRole('combobox', { name: 'Rate hotel' })).toHaveValue(
        'Adonis Elounda Bay',
      ),
    )
  },
})

const productProps = field.object({
  product: customField.lookup(products, {
    label: 'Product',
    control: { name: 'productPicker' },
  }),
})

/** Object values need a custom control; it searches through the typed `lookup` handle it receives. */
export const CustomControl = meta.story({
  render: () => (
    <LookupForm
      props={productProps}
      initial={{ product: { sku: 'linen', size: 'M' } }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('radio', { name: 'Linen shirt · L' }),
    )
    await waitFor(() =>
      expect(lastChange()['product']).toEqual({ sku: 'linen', size: 'L' }),
    )
  },
})
