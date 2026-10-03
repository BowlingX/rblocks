// fallow-ignore-file code-duplication
// spec-local component schemas intentionally match other spec shapes

import { memo } from 'react'

import type * as z from 'zod'

import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import {
  type PropsOf,
  defineComponent,
  defineResolverInput,
  field,
} from '#schema'

import { type SchemaRegistry, createPageDocument } from '../document.js'
import {
  type ResolveAction,
  createExternalDataStore,
} from '../external-data/index.js'
import { type ComponentRegistry, PageRenderer } from './index.js'

interface ProductData {
  price: number
  currency: string
}

const productInput = defineResolverInput<ProductData>()({
  name: 'product',
  input: field.object({ sku: field.string({ label: 'SKU' }) }),
})

const productListSchema = defineComponent({
  type: 'productList',
  props: field.object({
    title: field.string(),
    items: field.array(
      field.object({
        name: field.string(),
        details: field.external(productInput),
      }),
    ),
  }),
  defaultValues: () => ({ title: '', items: [] }),
})

type RenderedProps = PropsOf<typeof productListSchema>
type RenderedItem = RenderedProps['items'][number]

type StoredProps = z.input<typeof productListSchema.props>
type StoredItem = StoredProps['items'][number]

const testRegistry = {
  productList: productListSchema,
} satisfies SchemaRegistry

const cardRenders = new Map<string, number>()

const ProductCard = memo(function ProductCard({
  item,
}: {
  item: RenderedItem
}) {
  const { sku } = item.details.input
  cardRenders.set(sku, (cardRenders.get(sku) ?? 0) + 1)
  return (
    <div data-testid={`card-${sku}`}>
      <span data-testid={`card-name-${sku}`}>{item.name}</span>
      <span data-testid={`card-status-${sku}`}>{item.details.status}</span>
      {item.details.status === 'resolved' && (
        <span data-testid={`card-price-${sku}`}>
          {item.details.data?.price}
        </span>
      )}
    </div>
  )
})

function ProductListComponent({ title, items }: RenderedProps) {
  return (
    <div data-testid="product-list">
      <h1 data-testid="title">{title}</h1>
      {items.map((item, i) => (
        <ProductCard key={i} item={item} />
      ))}
    </div>
  )
}

const componentRegistry: ComponentRegistry<typeof testRegistry> = {
  productList: {
    schema: productListSchema,
    component: ProductListComponent,
  },
}

function makeResolve(pricesBySku: Record<string, number>): ResolveAction {
  return async (requests) =>
    Promise.all(
      requests.map(async ({ resolver, inputs }) => {
        if (resolver !== 'product') {
          throw new Error(`Unknown resolver: ${resolver}`)
        }
        const data = inputs.map((input) => {
          const { sku } = input as { sku: string }
          return { price: pricesBySku[sku] ?? 0, currency: 'EUR' }
        })
        return { data }
      }),
    )
}

function setupAndRender(
  initialItems: StoredItem[],
  prices: Record<string, number>,
) {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: testRegistry })
  const listId = doc.addNode('root', 'productList', {
    title: 'Catalog',
    items: initialItems,
  })
  const store = createExternalDataStore({
    doc,
    resolve: makeResolve(prices),
    debounceMs: 0,
  })
  store.fetchAll()

  render(
    <PageRenderer
      doc={doc}
      registry={componentRegistry}
      externalDataStore={store}
    />,
  )

  return { doc, listId, store, prices }
}

function getStoredProps(
  doc: ReturnType<typeof setupAndRender>['doc'],
  listId: string,
): StoredProps {
  const node = doc.getNode(listId)
  if (!node?.props) throw new Error('list props not available')
  return node.props as unknown as StoredProps
}

async function flushTimers() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(20)
  })
}

const initialItems: StoredItem[] = [
  { name: 'Alpha', details: { sku: 'A' } },
  { name: 'Beta', details: { sku: 'B' } },
  { name: 'Gamma', details: { sku: 'C' } },
]

type Setup = ReturnType<typeof setupAndRender>
const activeSetups = new Set<Setup>()

function track<T extends Setup>(setup: T): T {
  activeSetups.add(setup)
  return setup
}

describe('end-to-end render behavior', () => {
  beforeEach(() => {
    cardRenders.clear()
    vi.useFakeTimers()
  })

  afterEach(() => {
    for (const s of activeSetups) s.store.dispose()
    activeSetups.clear()
    cleanup()
    vi.useRealTimers()
  })

  it('does not re-render existing memoized cards when an item is appended to the array', async () => {
    const { doc, listId } = track(
      setupAndRender(initialItems, { A: 10, B: 20, C: 30, D: 40 }),
    )
    await flushTimers()

    expect(screen.getByTestId('card-price-A').textContent).toBe('10')
    expect(screen.getByTestId('card-price-B').textContent).toBe('20')
    expect(screen.getByTestId('card-price-C').textContent).toBe('30')

    const beforeRenders = new Map(cardRenders)

    await act(async () => {
      const props = getStoredProps(doc, listId)
      props.items.push({ name: 'Delta', details: { sku: 'D' } })
    })
    await flushTimers()

    expect(screen.getByTestId('card-D')).toBeInTheDocument()

    expect(cardRenders.get('A')).toBe(beforeRenders.get('A'))
    expect(cardRenders.get('B')).toBe(beforeRenders.get('B'))
    expect(cardRenders.get('C')).toBe(beforeRenders.get('C'))
    expect(cardRenders.get('D')).toBeGreaterThanOrEqual(1)
  })

  it('only re-renders the affected card when one item is refetched', async () => {
    const prices: Record<string, number> = { A: 10, B: 20, C: 30 }
    const { listId, store } = track(setupAndRender(initialItems, prices))
    await flushTimers()

    const beforeRenders = new Map(cardRenders)

    prices['B'] = 99
    await act(async () => {
      await store.refreshField(listId, 'items.1.details', { sku: 'B' })
    })
    await flushTimers()

    expect(screen.getByTestId('card-price-B').textContent).toBe('99')

    expect(cardRenders.get('A')).toBe(beforeRenders.get('A'))
    expect(cardRenders.get('C')).toBe(beforeRenders.get('C'))
    expect(cardRenders.get('B')!).toBeGreaterThan(beforeRenders.get('B')!)
  })

  it('only re-renders the affected card when one item field is edited', async () => {
    const { doc, listId } = track(
      setupAndRender(initialItems, { A: 10, B: 20, C: 30 }),
    )
    await flushTimers()

    const beforeRenders = new Map(cardRenders)

    await act(async () => {
      const props = getStoredProps(doc, listId)
      props.items[1]!.name = 'Beta Updated'
    })
    await flushTimers()

    expect(screen.getByTestId('card-name-B').textContent).toBe('Beta Updated')

    expect(cardRenders.get('A')).toBe(beforeRenders.get('A'))
    expect(cardRenders.get('C')).toBe(beforeRenders.get('C'))
    expect(cardRenders.get('B')!).toBeGreaterThan(beforeRenders.get('B')!)
  })
})
