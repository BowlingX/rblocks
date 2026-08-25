import { StrictMode } from 'react'

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ComponentRegistry, ExternalResolver, SchemaRegistry } from '#cms'

import { type PropsOf } from '#schema'

import type { StaticDocument } from './types.js'

import { resolveActionFrom } from '../__tests__/resolver-helpers.js'
import {
  ContainerComponent,
  ProductComponent,
  RichBlockComponent,
  TextComponent,
  containerSchema,
  productSchema,
  richTextSchema,
  textSchema,
  type ProductData,
} from '../__tests__/static-render-fixtures.js'
import { prepareStaticRender } from './client-render.js'
import { ClientStaticRenderer } from './client-renderer.js'

const specSchemaRegistry = {
  text: textSchema,
  richblock: richTextSchema,
  product: productSchema,
  container: containerSchema,
} satisfies SchemaRegistry

const specRegistry: ComponentRegistry<typeof specSchemaRegistry> = {
  text: { schema: textSchema, component: TextComponent },
  richblock: { schema: richTextSchema, component: RichBlockComponent },
  product: { schema: productSchema, component: ProductComponent },
  container: { schema: containerSchema, component: ContainerComponent },
}

function doc(root: StaticDocument['root']): StaticDocument {
  return { root }
}

function richTextValue(text: string) {
  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  }
}

describe('prepareStaticRender', () => {
  afterEach(cleanup)

  it('renders components and static richtext', async () => {
    const { node } = await prepareStaticRender({
      document: doc([
        { id: 'n1', type: 'text', props: { content: 'Plain' }, children: [] },
        {
          id: 'n2',
          type: 'richblock',
          props: { body: richTextValue('Rich body') },
          children: [],
        },
      ]),
      registry: specRegistry,
    })
    render(<>{node}</>)

    expect(screen.getByTestId('text')).toHaveTextContent('Plain')
    expect(screen.getByTestId('richblock')).toHaveTextContent('Rich body')
  })

  it('resolves external data fully before the tree is produced, in one batch', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 12, currency: 'EUR' })),
    )
    const resolve = vi.fn(resolveActionFrom({ products: resolver }))

    const { node, failures } = await prepareStaticRender({
      document: doc([
        {
          id: 'n1',
          type: 'product',
          props: { name: 'A', details: { sku: 'SKU-A' } },
          children: [],
        },
        {
          id: 'n2',
          type: 'product',
          props: { name: 'B', details: { sku: 'SKU-B' } },
          children: [],
        },
      ]),
      registry: specRegistry,
      resolve,
    })
    render(<>{node}</>)

    expect(screen.getAllByTestId('product')).toHaveLength(2)
    expect(screen.getAllByTestId('product-price')[0]).toHaveTextContent(
      '12 EUR',
    )
    expect(resolve).toHaveBeenCalledTimes(1)
    expect(failures).toEqual([])
  })

  it('reports resolver failures in the ledger and renders error fields', async () => {
    const resolver = vi.fn<ExternalResolver>(async () => {
      throw new Error('boom')
    })

    const { node, failures } = await prepareStaticRender({
      document: doc([
        {
          id: 'n1',
          type: 'product',
          props: { name: 'A', details: { sku: 'SKU-A' } },
          children: [],
        },
      ]),
      registry: specRegistry,
      resolve: resolveActionFrom({ products: resolver }),
    })
    render(<>{node}</>)

    expect(screen.getByTestId('product-error')).toHaveTextContent(
      'Error loading A',
    )
    expect(failures).toHaveLength(1)
    expect(failures[0]).toMatchObject({ nodeId: 'n1', resolver: 'products' })
  })

  it('renders slots with counts and inlines symbol-ref children', async () => {
    const { node } = await prepareStaticRender({
      document: doc([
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
                  symbolId: 'sym-doc',
                  props: {},
                  children: [
                    {
                      id: 'sym-inner',
                      type: 'text',
                      props: { content: 'inlined' },
                      children: [],
                    },
                  ],
                },
                {
                  id: 'n2',
                  type: 'text',
                  props: { content: 'direct' },
                  children: [],
                },
              ],
            },
          ],
        },
        { id: 'unknown', type: 'nope', props: {}, children: [] },
      ]),
      registry: specRegistry,
    })
    const { container } = render(<>{node}</>)

    const slot = container.querySelector('[data-slot="children"]')
    expect(slot).not.toBeNull()
    expect(slot).toHaveAttribute('data-slot-count', '2')
    const texts = screen.getAllByTestId('text')
    expect(texts).toHaveLength(2)
    expect(texts[0]).toHaveTextContent('inlined')
  })

  it('attaches a working refetch closure', async () => {
    let received: PropsOf<typeof productSchema> | null = null
    const registry: ComponentRegistry<typeof specSchemaRegistry> = {
      ...specRegistry,
      product: {
        schema: productSchema,
        component: (props: PropsOf<typeof productSchema>) => {
          received = props
          return null
        },
      },
    }
    let price = 1
    const resolver: ExternalResolver = async (inputs) =>
      inputs.map(() => ({ price: price++, currency: 'EUR' }))

    const { node } = await prepareStaticRender({
      document: doc([
        {
          id: 'n1',
          type: 'product',
          props: { name: 'A', details: { sku: 'SKU-A' } },
          children: [],
        },
      ]),
      registry,
      resolve: resolveActionFrom({ products: resolver }),
    })
    render(<>{node}</>)

    expect(received).not.toBeNull()
    const refetched = (await received!.refetch!('details', {
      sku: 'SKU-A2',
    })) as ProductData
    expect(refetched.price).toBe(2)
  })
})

describe('ClientStaticRenderer', () => {
  afterEach(cleanup)

  it('renders nothing until fully prepared and reports readiness', async () => {
    const resolver: ExternalResolver = async (inputs) =>
      inputs.map(() => ({ price: 7, currency: 'EUR' }))
    const onReadyChange = vi.fn()

    render(
      <ClientStaticRenderer
        document={doc([
          {
            id: 'n1',
            type: 'product',
            props: { name: 'A', details: { sku: 'SKU-A' } },
            children: [],
          },
        ])}
        registry={specRegistry}
        resolve={resolveActionFrom({ products: resolver })}
        onReadyChange={onReadyChange}
      />,
    )

    expect(screen.queryByTestId('product')).toBeNull()
    expect(onReadyChange).toHaveBeenLastCalledWith(false)
    await waitFor(() => {
      expect(screen.getByTestId('product-price')).toHaveTextContent('7 EUR')
      expect(onReadyChange).toHaveBeenLastCalledWith(true)
    })
  })

  it('reports a thrown prepare and renders nothing', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const brokenSchema = Object.create(textSchema, {
      props: {
        get() {
          throw new Error('broken schema')
        },
      },
    }) as typeof textSchema
    const registry: ComponentRegistry<typeof specSchemaRegistry> = {
      ...specRegistry,
      text: { schema: brokenSchema, component: TextComponent },
    }
    const onErrorChange = vi.fn()

    render(
      <ClientStaticRenderer
        document={doc([
          { id: 'n1', type: 'text', props: { content: 'x' }, children: [] },
        ])}
        registry={registry}
        onErrorChange={onErrorChange}
      />,
    )

    await waitFor(() => {
      expect(onErrorChange).toHaveBeenLastCalledWith(true)
    })
    expect(screen.queryByTestId('text')).toBeNull()
    expect(consoleError).toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it('resolves once under StrictMode and again only for a new document', async () => {
    const resolver: ExternalResolver = async (inputs) =>
      inputs.map(() => ({ price: 7, currency: 'EUR' }))
    const resolve = vi.fn(resolveActionFrom({ products: resolver }))
    const productDoc = (sku: string) =>
      doc([
        {
          id: 'n1',
          type: 'product',
          props: { name: 'A', details: { sku } },
          children: [],
        },
      ])

    const view = render(
      <StrictMode>
        <ClientStaticRenderer
          document={productDoc('SKU-A')}
          registry={specRegistry}
          resolve={resolve}
        />
      </StrictMode>,
    )
    await waitFor(() => {
      expect(screen.getByTestId('product-sku')).toHaveTextContent('SKU-A')
    })
    expect(resolve).toHaveBeenCalledTimes(1)

    view.rerender(
      <StrictMode>
        <ClientStaticRenderer
          document={productDoc('SKU-B')}
          registry={specRegistry}
          resolve={resolve}
        />
      </StrictMode>,
    )
    await waitFor(() => {
      expect(screen.getByTestId('product-sku')).toHaveTextContent('SKU-B')
    })
    expect(resolve).toHaveBeenCalledTimes(2)
  })
})
