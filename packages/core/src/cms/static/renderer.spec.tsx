// fallow-ignore-file code-duplication
// spec-local component schemas intentionally match external-data.spec.ts shapes

import React, { isValidElement } from 'react'

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'
import { z } from 'zod'

import type { ComponentRegistry, ExternalResolver, SchemaRegistry } from '#cms'

import { createPageDocument, useSlotChildCount } from '#cms'
import {
  type PropsOf,
  defineComponent,
  defineResolverInput,
  field,
} from '#schema'

import type { StaticDocument } from './types.js'

import { renderAsync } from '../__tests__/render-helpers.js'
import { resolveActionFrom } from '../__tests__/resolver-helpers.js'
import { collectStaticExternalData } from './external-collect.js'
import { StaticPageRenderer } from './renderer.js'
import styles from './renderer.module.css'
import { serializeDocument } from './serialize.js'

const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string(),
  }),
})

function TextComponent({ content }: PropsOf<typeof textSchema>) {
  return <p data-testid="text">{content}</p>
}

const richTextSchema = defineComponent({
  type: 'richblock',
  props: field.object({
    body: field.richtext(),
  }),
})

function RichBlockComponent({ body }: PropsOf<typeof richTextSchema>) {
  return <div data-testid="richblock">{body}</div>
}

interface ProductData {
  price: number
  currency: string
}

const productsInput = defineResolverInput<ProductData>()({
  name: 'products',
  input: field.object({ sku: field.string({ label: 'SKU' }) }),
})

const productSchema = defineComponent({
  type: 'product',
  props: field.object({
    name: field.string(),
    details: field.external(productsInput),
  }),
})

function ProductComponent({ name, details }: PropsOf<typeof productSchema>) {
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

const containerSchema = defineComponent({
  type: 'container',
  props: field.object({
    title: field.string(),
  }),
  slots: {
    children: { label: 'Content' },
  },
})

function ContainerComponent({ title, slots }: PropsOf<typeof containerSchema>) {
  return (
    <section data-testid="container">
      <div data-testid="container-title">{title}</div>
      <div data-testid="container-children">{slots.children}</div>
    </section>
  )
}

const nestedRichTextSchema = defineComponent({
  type: 'nestedrich',
  props: field.object({
    section: field.object({
      title: field.richtext({ singleBlock: { tag: 'heading' } }),
      items: field.array(
        field.object({
          description: field.richtext({ singleBlock: { tag: 'paragraph' } }),
        }),
      ),
    }),
  }),
})

function NestedRichComponent({
  section,
}: PropsOf<typeof nestedRichTextSchema>) {
  return (
    <div data-testid="nestedrich">
      <div data-testid="nested-title">{section.title}</div>
      {section.items?.map((item, i) => (
        <div key={i} data-testid={`nested-desc-${i}`}>
          {item.description}
        </div>
      ))}
    </div>
  )
}

const unionSchema = defineComponent({
  type: 'unionblock',
  props: field.object({
    items: field.array(
      field.discriminatedUnion('variant', [
        z.object({
          variant: z.literal('text'),
          body: field.richtext({ singleBlock: { tag: 'paragraph' } }),
        }),
        z.object({
          variant: z.literal('image'),
          src: field.string(),
        }),
      ]),
    ),
  }),
})

function UnionBlockComponent({ items }: PropsOf<typeof unionSchema>) {
  return (
    <div data-testid="unionblock">
      {items?.map((item, i) => (
        <div key={i} data-testid={`union-item-${i}`}>
          {item.variant === 'text' && (
            <div data-testid={`union-body-${i}`}>{item.body}</div>
          )}
          {item.variant === 'image' && (
            <span data-testid={`union-src-${i}`}>{item.src}</span>
          )}
        </div>
      ))}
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
  input: field.object({ city: field.string() }),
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

const mixedSchema = defineComponent({
  type: 'mixed',
  props: field.object({
    details: field.external(productsInput),
    body: field.richtext({ assets: { image: { widths: [400] } } }),
  }),
})

function MixedComponent({ details, body }: PropsOf<typeof mixedSchema>) {
  return (
    <div data-testid="mixed">
      <span data-testid="mixed-price">{details.data?.price}</span>
      <div data-testid="mixed-body">{body}</div>
    </div>
  )
}

const testSchemaRegistry = {
  text: textSchema,
  richblock: richTextSchema,
  product: productSchema,
  container: containerSchema,
  nestedrich: nestedRichTextSchema,
  unionblock: unionSchema,
  promo: promoSchema,
  dual: dualExternalSchema,
  mixed: mixedSchema,
} satisfies SchemaRegistry

const testComponentRegistry: ComponentRegistry<typeof testSchemaRegistry> = {
  text: { schema: textSchema, component: TextComponent },
  richblock: { schema: richTextSchema, component: RichBlockComponent },
  product: { schema: productSchema, component: ProductComponent },
  container: { schema: containerSchema, component: ContainerComponent },
  nestedrich: { schema: nestedRichTextSchema, component: NestedRichComponent },
  unionblock: { schema: unionSchema, component: UnionBlockComponent },
  promo: { schema: promoSchema, component: PromoComponent },
  dual: { schema: dualExternalSchema, component: DualExternalComponent },
  mixed: { schema: mixedSchema, component: MixedComponent },
}

function doc(root: StaticDocument['root']) {
  return { root }
}

describe('StaticPageRenderer', () => {
  afterEach(cleanup)

  it('renders a simple text node', async () => {
    const tree = doc([
      {
        id: 'n1',
        type: 'text',
        props: { content: 'Hello world' },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
    })
    await renderAsync(jsx)

    expect(screen.getByTestId('text')).toHaveTextContent('Hello world')
  })

  it('renders multiple nodes', async () => {
    const tree = doc([
      { id: 'n1', type: 'text', props: { content: 'First' }, children: [] },
      { id: 'n2', type: 'text', props: { content: 'Second' }, children: [] },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
    })
    await renderAsync(jsx)

    const texts = screen.getAllByTestId('text')
    expect(texts).toHaveLength(2)
    expect(texts[0]).toHaveTextContent('First')
    expect(texts[1]).toHaveTextContent('Second')
  })

  it('renders richtext from ProseMirror JSON', async () => {
    const tree = doc([
      {
        id: 'n1',
        type: 'richblock',
        props: {
          body: {
            type: 'doc',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Hello rich' }],
              },
            ],
          },
        },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
    })
    await renderAsync(jsx)

    expect(screen.getByTestId('richblock')).toHaveTextContent('Hello rich')
  })

  it('does not wrap richtext in data-richtext-field', async () => {
    const tree = doc([
      {
        id: 'n1',
        type: 'richblock',
        props: {
          body: {
            type: 'doc',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'No wrapper' }],
              },
            ],
          },
        },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
    })
    const { container } = await renderAsync(jsx)

    expect(container.querySelector('[data-richtext-field]')).toBeNull()
  })

  it('resolves external data inline', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 42, currency: 'EUR' })),
    )

    const tree = doc([
      {
        id: 'n1',
        type: 'product',
        props: { name: 'Widget', details: { sku: 'ABC-123' } },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
      resolve: resolveActionFrom({ products: resolver }),
    })
    await renderAsync(jsx)

    expect(screen.getByTestId('product')).toBeInTheDocument()
    expect(screen.getByTestId('product-name')).toHaveTextContent('Widget')
    expect(screen.getByTestId('product-sku')).toHaveTextContent('ABC-123')
    expect(screen.getByTestId('product-price')).toHaveTextContent('42 EUR')
  })

  it('renders a component combining external fields and richtext with assets', async () => {
    const productResolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 42, currency: 'EUR' })),
    )
    const assetResolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map((input) => {
        const { value } = input as {
          value: { id: string; kind: string }[]
        }
        return value.map((marker) => ({
          id: marker.id,
          kind: marker.kind,
          mimeType: 'image/png',
          width: 800,
          height: 500,
          thumbhash: null,
          src: `signed/${marker.id}`,
          sources: [{ width: 400, url: `signed/${marker.id}/400` }],
          downloadUrl: null,
          altText: 'Rich asset',
          customMetadata: null,
        }))
      }),
    )

    const tree = doc([
      {
        id: 'n1',
        type: 'mixed',
        props: {
          details: { sku: 'ABC-123' },
          body: {
            type: 'doc',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Mixed body' }],
              },
              {
                type: 'asset',
                attrs: {
                  id: 'a1b2c3d4-1234-4abc-8def-1234567890ab',
                  kind: 'image',
                  width: 800,
                  height: 500,
                  thumbhash: null,
                },
              },
            ],
          },
        },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
      resolve: resolveActionFrom({
        products: productResolver,
        'blocks:asset': assetResolver,
      }),
    })
    const { container } = await renderAsync(jsx)

    expect(screen.getByTestId('mixed-price')).toHaveTextContent('42')
    expect(screen.getByTestId('mixed-body')).toHaveTextContent('Mixed body')
    const img = container.querySelector('img')
    expect(img?.getAttribute('src')).toBe(
      'signed/a1b2c3d4-1234-4abc-8def-1234567890ab',
    )
    expect(img?.getAttribute('alt')).toBe('Rich asset')
    expect(assetResolver).toHaveBeenCalledTimes(1)
  })

  it('renders error state when resolver fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const resolver = vi.fn<ExternalResolver>(async () => {
      throw new Error('Network error')
    })

    const tree = doc([
      {
        id: 'n1',
        type: 'product',
        props: { name: 'Widget', details: { sku: 'FAIL' } },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
      resolve: resolveActionFrom({ products: resolver }),
    })
    await renderAsync(jsx)

    expect(screen.getByTestId('product-error')).toHaveTextContent(
      'Error loading Widget',
    )
    expect(consoleError).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it('renders from a pre-built external handle with a single resolve call', async () => {
    const tree = doc([
      {
        id: 'n1',
        type: 'product',
        props: { name: 'Widget', details: { sku: 'ABC-123' } },
        children: [],
      },
    ])
    const productResolver: ExternalResolver = (inputs) =>
      Promise.resolve(inputs.map(() => ({ price: 42, currency: 'EUR' })))
    const resolveAction = vi.fn(
      resolveActionFrom({ products: productResolver }),
    )
    const external = collectStaticExternalData(
      tree,
      testComponentRegistry,
      resolveAction,
    )

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
      resolve: resolveAction,
      external,
    })
    await renderAsync(jsx)

    expect(screen.getByTestId('product-price')).toHaveTextContent('42 EUR')
    expect(resolveAction).toHaveBeenCalledTimes(1)
  })

  it('renders slots with nested children', async () => {
    const tree = doc([
      {
        id: 'n1',
        type: 'container',
        props: { title: 'My Section' },
        children: [
          {
            id: 'n1:children',
            type: '$slot',
            props: {},
            slotName: 'children',
            children: [
              {
                id: 'n2',
                type: 'text',
                props: { content: 'Inside slot' },
                children: [],
              },
            ],
          },
        ],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
    })
    await renderAsync(jsx)

    expect(screen.getByTestId('container-title')).toHaveTextContent(
      'My Section',
    )
    expect(screen.getByTestId('container-children')).toHaveTextContent(
      'Inside slot',
    )
  })

  it('delivers declared slots even when the node has no children', async () => {
    const tree = doc([
      {
        id: 'n1',
        type: 'container',
        props: { title: 'Empty section' },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
    })
    const { container } = await renderAsync(jsx)

    expect(screen.getByTestId('container-title')).toHaveTextContent(
      'Empty section',
    )
    const slotElement = container.querySelector('[data-slot="children"]')
    expect(slotElement).not.toBeNull()
    expect(slotElement).toHaveAttribute('data-slot-count', '0')
  })

  it('renders richtext nested in objects and arrays', async () => {
    const tree = doc([
      {
        id: 'n1',
        type: 'nestedrich',
        props: {
          section: {
            title: {
              type: 'doc',
              content: [
                {
                  type: 'heading',
                  attrs: { level: 1 },
                  content: [{ type: 'text', text: 'Nested heading' }],
                },
              ],
            },
            items: [
              {
                description: {
                  type: 'doc',
                  content: [
                    {
                      type: 'paragraph',
                      content: [{ type: 'text', text: 'Item one' }],
                    },
                  ],
                },
              },
              {
                description: {
                  type: 'doc',
                  content: [
                    {
                      type: 'paragraph',
                      content: [{ type: 'text', text: 'Item two' }],
                    },
                  ],
                },
              },
            ],
          },
        },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
    })
    await renderAsync(jsx)

    expect(screen.getByTestId('nested-title')).toHaveTextContent(
      'Nested heading',
    )
    expect(screen.getByTestId('nested-desc-0')).toHaveTextContent('Item one')
    expect(screen.getByTestId('nested-desc-1')).toHaveTextContent('Item two')
  })

  it('renders richtext inside discriminated union variants', async () => {
    const tree = doc([
      {
        id: 'n1',
        type: 'unionblock',
        props: {
          items: [
            {
              variant: 'text',
              body: {
                type: 'doc',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Union rich text' }],
                  },
                ],
              },
            },
            { variant: 'image', src: 'test.png' },
          ],
        },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
    })
    await renderAsync(jsx)

    expect(screen.getByTestId('union-body-0')).toHaveTextContent(
      'Union rich text',
    )
    expect(screen.getByTestId('union-src-1')).toHaveTextContent('test.png')
  })

  it('skips unknown component types gracefully', async () => {
    const tree = doc([
      { id: 'n1', type: 'unknown-thing', props: {}, children: [] },
      {
        id: 'n2',
        type: 'text',
        props: { content: 'Still here' },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
    })
    await renderAsync(jsx)

    expect(screen.queryByTestId('text')).toHaveTextContent('Still here')
  })

  it('skips external fields in out-of-scope discriminatedUnion branch', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 55, currency: 'CHF' })),
    )

    const tree = doc([
      {
        id: 'n1',
        type: 'promo',
        props: {
          heading: 'Sale',
          content: { kind: 'static', text: 'Everything must go!' },
        },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
      resolve: resolveActionFrom({ products: resolver }),
    })
    await renderAsync(jsx)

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

    const tree = doc([
      {
        id: 'n1',
        type: 'promo',
        props: {
          heading: 'Sale',
          content: {
            kind: 'static',
            text: 'Everything must go!',
            product: { sku: 'LEFTOVER-001' },
          },
        },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
      resolve: resolveActionFrom({ products: resolver }),
    })
    await renderAsync(jsx)

    expect(screen.getByTestId('promo-static')).toBeInTheDocument()
    expect(resolver).not.toHaveBeenCalled()
  })

  it('resolves external fields in active discriminatedUnion branch', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 55, currency: 'CHF' })),
    )

    const tree = doc([
      {
        id: 'n1',
        type: 'promo',
        props: {
          heading: 'Featured',
          content: { kind: 'product', product: { sku: 'P-100' } },
        },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
      resolve: resolveActionFrom({ products: resolver }),
    })
    await renderAsync(jsx)

    expect(screen.getByTestId('promo-product')).toBeInTheDocument()
    expect(screen.getByTestId('promo-heading')).toHaveTextContent('Featured')
    expect(screen.getByTestId('promo-price')).toHaveTextContent('55 CHF')
    expect(resolver).toHaveBeenCalled()
  })

  it('only calls the resolver for the active branch when both branches have external fields', async () => {
    const productResolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 77, currency: 'USD' })),
    )
    const weatherResolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ forecast: 'sunny' })),
    )

    const tree = doc([
      {
        id: 'n1',
        type: 'dual',
        props: {
          label: 'Berlin',
          source: { kind: 'weather', data: { city: 'berlin' } },
        },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
      resolve: resolveActionFrom({
        products: productResolver,
        weather: weatherResolver,
      }),
    })
    await renderAsync(jsx)

    expect(screen.getByTestId('dual-weather')).toBeInTheDocument()
    expect(screen.getByTestId('dual-forecast')).toHaveTextContent('sunny')
    expect(weatherResolver).toHaveBeenCalled()
    expect(productResolver).not.toHaveBeenCalled()
  })

  it('resolves external data inside slotted children', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 99, currency: 'GBP' })),
    )

    const tree = doc([
      {
        id: 'n1',
        type: 'container',
        props: { title: 'Wrapper' },
        children: [
          {
            id: 'n1:children',
            type: '$slot',
            props: {},
            slotName: 'children',
            children: [
              {
                id: 'n2',
                type: 'product',
                props: { name: 'Nested', details: { sku: 'N-1' } },
                children: [],
              },
            ],
          },
        ],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
      resolve: resolveActionFrom({ products: resolver }),
    })
    await renderAsync(jsx)

    expect(screen.getByTestId('product-name')).toHaveTextContent('Nested')
    expect(screen.getByTestId('product-price')).toHaveTextContent('99 GBP')
  })
})

describe('StaticPageRenderer slot counts', () => {
  afterEach(cleanup)

  it('delivers the direct child count on the slot element, counting a symbol-ref as one', async () => {
    const ContainerSpy = vi.fn(
      ({ title, slots }: PropsOf<typeof containerSchema>) => (
        <section data-testid="container">
          <div data-testid="container-title">{title}</div>
          <div data-testid="container-children">{slots.children}</div>
        </section>
      ),
    )
    const registry: ComponentRegistry<typeof testSchemaRegistry> = {
      ...testComponentRegistry,
      container: { schema: containerSchema, component: ContainerSpy },
    }

    const tree = doc([
      {
        id: 'n1',
        type: 'container',
        props: { title: 'Wrapper' },
        children: [
          {
            id: 'n1:children',
            type: '$slot',
            props: {},
            slotName: 'children',
            children: [
              {
                id: 'sym-1',
                type: '$symbol-ref',
                symbolId: 'sym-doc-id',
                props: {},
                children: [
                  {
                    id: 'sym-inner-1',
                    type: 'text',
                    props: { content: 'first inlined' },
                    children: [],
                  },
                  {
                    id: 'sym-inner-2',
                    type: 'text',
                    props: { content: 'second inlined' },
                    children: [],
                  },
                ],
              },
              {
                id: 'n2',
                type: 'text',
                props: { content: 'direct child' },
                children: [],
              },
            ],
          },
        ],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry,
    })
    const { container } = await renderAsync(jsx)

    const receivedSlots = (
      ContainerSpy.mock.calls[0]![0] as PropsOf<typeof containerSchema>
    ).slots
    expect(
      (receivedSlots as unknown as { $counts: Record<string, number> }).$counts,
    ).toEqual({ children: 2 })
    const slotValue = receivedSlots.children
    expect(isValidElement(slotValue)).toBe(true)
    const slotProps = (slotValue as React.ReactElement).props as Record<
      string,
      unknown
    >
    expect(slotProps['data-slot']).toBe('children')
    expect(slotProps['data-slot-count']).toBe(2)

    const slotElement = container.querySelector('[data-slot="children"]')
    expect(slotElement).not.toBeNull()
    expect(slotElement).toHaveClass(styles['slot']!)
    expect(screen.getAllByTestId('text')).toHaveLength(3)
    // No wrapper between slot and component, so a parent's grid or flex reaches it.
    expect(slotElement!.lastElementChild).toHaveAttribute('data-testid', 'text')

    function CountProbe({
      slots,
    }: {
      slots: PropsOf<typeof containerSchema>['slots']
    }) {
      const count = useSlotChildCount(slots, 'children')
      return <div data-testid="count-probe" data-count={count} />
    }
    render(<CountProbe slots={receivedSlots} />)
    expect(screen.getByTestId('count-probe').dataset['count']).toBe('2')
  })
})

describe('StaticPageRenderer __id propagation', () => {
  afterEach(cleanup)

  const itemListSchema = defineComponent({
    type: 'itemList',
    props: field.object({
      items: field.array(field.object({ label: field.string() })),
    }),
  })

  type ItemListProps = PropsOf<typeof itemListSchema>

  it('passes __id through serializeDocument to the rendered component', async () => {
    const ItemListComponent = vi.fn(({ items }: ItemListProps) => (
      <ul data-testid="itemlist">
        {items?.map((item) => (
          <li key={item.__id} data-testid={`item-${item.label}`}>
            {item.label}
          </li>
        ))}
      </ul>
    ))

    const registry: ComponentRegistry<{ itemList: typeof itemListSchema }> = {
      itemList: { schema: itemListSchema, component: ItemListComponent },
    }

    const ydoc = new Y.Doc()
    const pageDoc = createPageDocument({
      ydoc,
      registry: { itemList: itemListSchema },
    })
    pageDoc.addNode('root', 'itemList', {
      items: [{ label: 'a' }, { label: 'b' }, { label: 'c' }],
    })

    const staticDoc = serializeDocument(pageDoc)

    const node = staticDoc.root[0]!
    const items = (node.props as { items: { __id?: string }[] }).items
    for (const item of items) {
      expect(item.__id).toMatch(/^[0-9a-f-]{36}$/iu)
    }
    const ids = items.map((i) => i.__id)
    expect(new Set(ids).size).toBe(3)

    const jsx = await StaticPageRenderer({
      document: staticDoc,
      registry,
    })
    await renderAsync(jsx)

    expect(screen.getByTestId('itemlist')).toBeInTheDocument()
    expect(screen.getByTestId('item-a')).toBeInTheDocument()
    expect(screen.getByTestId('item-b')).toBeInTheDocument()
    expect(screen.getByTestId('item-c')).toBeInTheDocument()

    expect(ItemListComponent).toHaveBeenCalled()
    const props = ItemListComponent.mock.calls[0]![0] as ItemListProps
    for (const item of props.items ?? []) {
      expect(item.__id).toMatch(/^[0-9a-f-]{36}$/iu)
    }
  })

  it('renders inlined symbol-ref children through the registry', async () => {
    // The backend inlines `$symbol-ref` recursively; the renderer must walk
    // into its `children` rather than bailing out on the unknown type.
    const tree = doc([
      {
        id: 'sym-ref-1',
        type: '$symbol-ref',
        symbolId: 'sym-doc-id',
        props: {},
        children: [
          {
            id: 'sym-inner-1',
            type: 'text',
            props: { content: 'from inlined symbol' },
            children: [],
          },
        ],
      },
      {
        id: 'sibling-1',
        type: 'text',
        props: { content: 'sibling on the page' },
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
    })
    await renderAsync(jsx)

    const texts = screen.getAllByTestId('text')
    expect(texts).toHaveLength(2)
    expect(texts[0]).toHaveTextContent('from inlined symbol')
    expect(texts[1]).toHaveTextContent('sibling on the page')
  })

  it('renders a symbol-ref with empty children as nothing (unresolved symbol)', async () => {
    // Unresolved symbols come through with empty children; render nothing
    // rather than throw or show the placeholder.
    const tree = doc([
      {
        id: 'sym-ref-2',
        type: '$symbol-ref',
        symbolId: 'missing-sym',
        props: {},
        children: [],
      },
    ])

    const jsx = await StaticPageRenderer({
      document: tree,
      registry: testComponentRegistry,
    })
    await renderAsync(jsx)

    expect(screen.queryByTestId('text')).toBeNull()
  })
})
