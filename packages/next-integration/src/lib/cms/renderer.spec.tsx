import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'
import { z } from 'zod'
import {
  defineComponent,
  defineResolverInput,
  field,
  type PropsOf,
} from '@/lib/schema/cms'
import { createPageDocument, type SchemaRegistry } from './document'
import {
  createExternalDataStore,
  type ExternalResolver,
  type ResolveAction,
} from './external-data'
import { PageRenderer } from './renderer'

const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string(),
  }),
})

function TextComponent({ content }: PropsOf<typeof textSchema>) {
  return <p data-testid="text">{content}</p>
}

interface ProductData {
  price: number
  currency: string
}

const productsInput = defineResolverInput<ProductData>()({
  name: 'products',
  input: { sku: field.string({ label: 'SKU' }) },
})

const productSchema = defineComponent({
  type: 'product',
  props: field.object({
    name: field.string(),
    details: field.external(productsInput),
  }),
})

function ProductComponent({ name, details }: PropsOf<typeof productSchema>) {
  if (details.status === 'loading') {
    return <div data-testid="product-loading">Loading {name}...</div>
  }
  if (details.status === 'error') {
    return <div data-testid="product-error">Error loading {name}</div>
  }
  return (
    <div data-testid="product">
      <span data-testid="product-name">{name}</span>
      <span data-testid="product-sku">{details.input.sku}</span>
      <span data-testid="product-price">
        {details.data?.price} {details.data?.currency}
      </span>
    </div>
  )
}

const promoSchema = defineComponent({
  type: 'promo',
  props: field.object({
    heading: field.string(),
    content: field.discriminatedUnion(
      'kind',
      [
        z.object({
          kind: z.literal('static'),
          text: field.string(),
        }),
        z.object({
          kind: z.literal('product'),
          product: field.external(productsInput),
        }),
      ],
      { discriminatorLabel: 'Content Type' },
    ),
  }),
})

function PromoComponent({ heading, content }: PropsOf<typeof promoSchema>) {
  if (content.kind === 'static') {
    return (
      <div data-testid="promo-static">
        <span data-testid="promo-heading">{heading}</span>
        <span data-testid="promo-text">{content.text}</span>
      </div>
    )
  }
  if (content.product.status === 'loading') {
    return <div data-testid="promo-loading">Loading promo...</div>
  }
  return (
    <div data-testid="promo-product">
      <span data-testid="promo-heading">{heading}</span>
      <span data-testid="promo-price">
        {content.product.data?.price} {content.product.data?.currency}
      </span>
    </div>
  )
}

interface WeatherData {
  forecast: string
}

const weatherInput = defineResolverInput<WeatherData>()({
  name: 'weather',
  input: { city: field.string() },
})

const dualExternalSchema = defineComponent({
  type: 'dual',
  props: field.object({
    label: field.string(),
    source: field.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('product'),
        data: field.external(productsInput),
      }),
      z.object({
        kind: z.literal('weather'),
        data: field.external(weatherInput),
      }),
    ]),
  }),
})

function DualExternalComponent({
  label,
  source,
}: PropsOf<typeof dualExternalSchema>) {
  if (source.data.status === 'loading') {
    return <div data-testid="dual-loading">Loading {label}...</div>
  }
  if (source.kind === 'product') {
    return (
      <div data-testid="dual-product">
        <span data-testid="dual-label">{label}</span>
        <span data-testid="dual-price">
          {(source.data.data as ProductData)?.price}{' '}
          {(source.data.data as ProductData)?.currency}
        </span>
      </div>
    )
  }
  return (
    <div data-testid="dual-weather">
      <span data-testid="dual-label">{label}</span>
      <span data-testid="dual-forecast">
        {(source.data.data as WeatherData)?.forecast}
      </span>
    </div>
  )
}

const testRegistry = {
  text: textSchema,
  product: productSchema,
  promo: promoSchema,
  dual: dualExternalSchema,
} satisfies SchemaRegistry

const componentRegistry = {
  text: { schema: textSchema, component: TextComponent },
  product: { schema: productSchema, component: ProductComponent },
  promo: { schema: promoSchema, component: PromoComponent },
  dual: { schema: dualExternalSchema, component: DualExternalComponent },
} as const

function resolveActionFrom(
  resolvers: Record<string, ExternalResolver>,
): ResolveAction {
  return async (requests) =>
    Promise.all(
      requests.map(async ({ resolver: name, inputs }) => {
        const resolver = resolvers[name]
        if (!resolver) throw new Error(`Resolver "${name}" not found`)
        const data = await resolver(inputs, {
          signal: AbortSignal.timeout(30_000),
        })
        return { data }
      }),
    )
}

function setup(resolvers: Record<string, ExternalResolver> = {}) {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: testRegistry })
  const store = createExternalDataStore({
    doc,
    resolve: resolveActionFrom(resolvers),
  })
  return { ydoc, doc, store }
}

async function flushStore() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10)
  })
}

describe('PageRenderer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('renders a simple text node', () => {
    const { doc } = setup()
    doc.addNode('root', 'text', { content: 'Hello world' })

    render(<PageRenderer doc={doc} registry={componentRegistry} />)

    expect(screen.getByTestId('text')).toHaveTextContent('Hello world')
  })

  it('renders external field in loading state before data arrives', () => {
    const resolver = vi.fn<ExternalResolver>(() => new Promise(() => {}))
    const { doc, store } = setup({ products: resolver })

    doc.addNode('root', 'product', {
      name: 'Widget',
      details: { sku: 'ABC-123' },
    })

    render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    expect(screen.getByTestId('product-loading')).toHaveTextContent(
      'Loading Widget...',
    )
  })

  it('renders resolved external data', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 42, currency: 'EUR' })),
    )
    const { doc, store } = setup({ products: resolver })

    doc.addNode('root', 'product', {
      name: 'Widget',
      details: { sku: 'ABC-123' },
    })

    render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    expect(screen.getByTestId('product-loading')).toBeInTheDocument()

    await flushStore()

    expect(screen.getByTestId('product')).toBeInTheDocument()
    expect(screen.getByTestId('product-name')).toHaveTextContent('Widget')
    expect(screen.getByTestId('product-sku')).toHaveTextContent('ABC-123')
    expect(screen.getByTestId('product-price')).toHaveTextContent('42 EUR')
  })

  it('renders error state when resolver fails', async () => {
    const resolver = vi.fn<ExternalResolver>(async () => {
      throw new Error('Network error')
    })
    const { doc, store } = setup({ products: resolver })

    doc.addNode('root', 'product', {
      name: 'Widget',
      details: { sku: 'FAIL' },
    })

    render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    await flushStore()

    expect(screen.getByTestId('product-error')).toHaveTextContent(
      'Error loading Widget',
    )
  })

  it('renders multiple nodes with mixed types', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 99, currency: 'USD' })),
    )
    const { doc, store } = setup({ products: resolver })

    doc.addNode('root', 'text', { content: 'Header' })
    doc.addNode('root', 'product', {
      name: 'Gadget',
      details: { sku: 'G-001' },
    })
    doc.addNode('root', 'text', { content: 'Footer' })

    render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    expect(screen.getAllByTestId('text')).toHaveLength(2)
    expect(screen.getByTestId('product-loading')).toBeInTheDocument()

    await flushStore()

    expect(screen.getByTestId('product')).toBeInTheDocument()
    expect(screen.getByTestId('product-price')).toHaveTextContent('99 USD')
  })

  it('updates when node props change via Yjs', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 10, currency: 'GBP' })),
    )
    const { doc, store, ydoc } = setup({ products: resolver })

    const nodeId = doc.addNode('root', 'product', {
      name: 'Original',
      details: { sku: 'V1' },
    })

    render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    await flushStore()

    expect(screen.getByTestId('product-name')).toHaveTextContent('Original')

    act(() => {
      const values = ydoc.getMap('values')
      const nodeMap = values.get(nodeId) as Y.Map<unknown>
      const propsMap = nodeMap.get('props') as Y.Map<unknown>
      propsMap.set('name', 'Updated')
    })

    expect(screen.getByTestId('product-name')).toHaveTextContent('Updated')
  })

  it('skips external fields in out-of-scope discriminatedUnion branch', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 55, currency: 'CHF' })),
    )
    const { doc, store } = setup({ products: resolver })

    doc.addNode('root', 'promo', {
      heading: 'Sale',
      content: { kind: 'static', text: 'Everything must go!' },
    })

    render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    await flushStore()

    expect(screen.getByTestId('promo-static')).toBeInTheDocument()
    expect(screen.getByTestId('promo-heading')).toHaveTextContent('Sale')
    expect(screen.getByTestId('promo-text')).toHaveTextContent(
      'Everything must go!',
    )
    expect(resolver).not.toHaveBeenCalled()
  })

  it('skips resolver when switching away from external branch with leftover props', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 55, currency: 'CHF' })),
    )
    const { doc, store } = setup({ products: resolver })

    doc.addNode('root', 'promo', {
      heading: 'Sale',
      content: {
        kind: 'static',
        text: 'Everything must go!',
        product: { sku: 'LEFTOVER-001' },
      },
    } as never)

    render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    await flushStore()

    expect(screen.getByTestId('promo-static')).toBeInTheDocument()
    expect(resolver).not.toHaveBeenCalled()
  })

  it('resolves external fields in active discriminatedUnion branch', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 55, currency: 'CHF' })),
    )
    const { doc, store } = setup({ products: resolver })

    doc.addNode('root', 'promo', {
      heading: 'Featured',
      content: { kind: 'product', product: { sku: 'P-100' } },
    })

    render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    expect(screen.getByTestId('promo-loading')).toBeInTheDocument()

    await flushStore()

    expect(screen.getByTestId('promo-product')).toBeInTheDocument()
    expect(screen.getByTestId('promo-heading')).toHaveTextContent('Featured')
    expect(screen.getByTestId('promo-price')).toHaveTextContent('55 CHF')
    expect(resolver).toHaveBeenCalledOnce()
  })

  it('only calls the resolver for the active branch when both branches have external fields', async () => {
    const productResolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 77, currency: 'USD' })),
    )
    const weatherResolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ forecast: 'sunny' })),
    )
    const { doc, store } = setup({
      products: productResolver,
      weather: weatherResolver,
    })

    doc.addNode('root', 'dual', {
      label: 'Berlin',
      source: { kind: 'weather', data: { city: 'berlin' } },
    })

    render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    await flushStore()

    expect(screen.getByTestId('dual-weather')).toBeInTheDocument()
    expect(screen.getByTestId('dual-forecast')).toHaveTextContent('sunny')
    expect(weatherResolver).toHaveBeenCalledOnce()
    expect(productResolver).not.toHaveBeenCalled()
  })

  it('cleans up store on unmount', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 1, currency: 'JPY' })),
    )
    const { doc, store } = setup({ products: resolver })

    doc.addNode('root', 'product', {
      name: 'Test',
      details: { sku: 'T-1' },
    })

    const { unmount } = render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    await flushStore()

    expect(screen.getByTestId('product')).toBeInTheDocument()

    unmount()

    expect(screen.queryByTestId('product')).not.toBeInTheDocument()
  })
})
