import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type {
  ComponentRegistry,
  ExternalResolver,
  ResolveAction,
  SchemaRegistry,
} from '#cms'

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

function ProductComponent({ name }: PropsOf<typeof productSchema>) {
  return <div data-testid="product">{name}</div>
}

const richAssetSchema = defineComponent({
  type: 'richasset',
  props: field.object({
    body: field.richtext({ assets: { image: { widths: [400] } } }),
  }),
})

function RichAssetComponent({ body }: PropsOf<typeof richAssetSchema>) {
  return <div data-testid="richasset">{body}</div>
}

const productListSchema = defineComponent({
  type: 'productList',
  props: field.object({
    items: field.array(
      field.object({
        label: field.string(),
        details: field.external(productsInput),
      }),
    ),
  }),
})

function ProductListComponent({ items }: PropsOf<typeof productListSchema>) {
  return (
    <ul data-testid="product-list">
      {items?.map((item, i) => (
        <li key={i} data-testid={`item-${i}`}>
          {item.label}:{' '}
          {item.details.status === 'resolved'
            ? `${item.details.data?.price} ${item.details.data?.currency}`
            : 'pending'}
        </li>
      ))}
    </ul>
  )
}

const testSchemaRegistry = {
  product: productSchema,
  richasset: richAssetSchema,
  productList: productListSchema,
} satisfies SchemaRegistry

const testComponentRegistry: ComponentRegistry<typeof testSchemaRegistry> = {
  product: { schema: productSchema, component: ProductComponent },
  richasset: { schema: richAssetSchema, component: RichAssetComponent },
  productList: { schema: productListSchema, component: ProductListComponent },
}

function doc(root: StaticDocument['root']): StaticDocument {
  return { root }
}

const richBodyWithAsset = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'Body copy' }],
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
}

describe('collectStaticExternalData', () => {
  afterEach(cleanup)

  it('resolves to an empty ledger when every resolver succeeds', async () => {
    const productResolver = vi.fn<ExternalResolver>((inputs) =>
      Promise.resolve(inputs.map(() => ({ price: 42, currency: 'EUR' }))),
    )
    const assetResolver = vi.fn<ExternalResolver>((inputs) =>
      Promise.resolve(inputs.map(() => [])),
    )

    const tree = doc([
      {
        id: 'n1',
        type: 'product',
        props: { name: 'Widget', details: { sku: 'ABC-123' } },
        children: [],
      },
      {
        id: 'rich-1',
        type: 'richasset',
        props: { body: richBodyWithAsset },
        children: [],
      },
    ])

    const external = collectStaticExternalData(
      tree,
      testComponentRegistry,
      resolveActionFrom({
        products: productResolver,
        'blocks:asset': assetResolver,
      }),
    )

    await expect(external.failures).resolves.toEqual([])
    expect(productResolver).toHaveBeenCalledTimes(1)
    expect(assetResolver).toHaveBeenCalledTimes(1)
  })

  it('records resolver name, node id, field path and message when an external field resolver fails', async () => {
    const resolver = vi.fn<ExternalResolver>(() =>
      Promise.reject(new Error('Network error')),
    )

    const tree = doc([
      {
        id: 'n1',
        type: 'product',
        props: { name: 'Widget', details: { sku: 'FAIL' } },
        children: [],
      },
    ])

    const external = collectStaticExternalData(
      tree,
      testComponentRegistry,
      resolveActionFrom({ products: resolver }),
    )

    await expect(external.failures).resolves.toEqual([
      {
        resolver: 'products',
        nodeId: 'n1',
        fieldPath: 'details',
        message: 'Network error',
      },
    ])
  })

  it('records richtext asset failures under the asset resolver with the richtext field path', async () => {
    const assetResolver = vi.fn<ExternalResolver>(() =>
      Promise.reject(new Error('asset backend down')),
    )

    const tree = doc([
      {
        id: 'rich-1',
        type: 'richasset',
        props: { body: richBodyWithAsset },
        children: [],
      },
    ])

    const external = collectStaticExternalData(
      tree,
      testComponentRegistry,
      resolveActionFrom({ 'blocks:asset': assetResolver }),
    )

    await expect(external.failures).resolves.toEqual([
      {
        resolver: 'blocks:asset',
        nodeId: 'rich-1',
        fieldPath: 'body',
        message: 'asset backend down',
      },
    ])
  })

  it('deduplicates identical resolver inputs while keeping one ledger entry per field', async () => {
    const resolver = vi.fn<ExternalResolver>(() =>
      Promise.reject(new Error('down')),
    )

    const tree = doc([
      {
        id: 'n1',
        type: 'product',
        props: { name: 'First', details: { sku: 'DUP-1' } },
        children: [],
      },
      {
        id: 'n2',
        type: 'product',
        props: { name: 'Second', details: { sku: 'DUP-1' } },
        children: [],
      },
    ])

    const external = collectStaticExternalData(
      tree,
      testComponentRegistry,
      resolveActionFrom({ products: resolver }),
    )
    const failures = await external.failures

    expect(resolver).toHaveBeenCalledTimes(1)
    expect(resolver.mock.calls[0]![0]).toEqual([{ sku: 'DUP-1' }])
    expect(failures).toEqual([
      {
        resolver: 'products',
        nodeId: 'n1',
        fieldPath: 'details',
        message: 'down',
      },
      {
        resolver: 'products',
        nodeId: 'n2',
        fieldPath: 'details',
        message: 'down',
      },
    ])
  })

  it('stringifies non-Error rejection values into the ledger message', async () => {
    const rejection: unknown = { code: 500 }
    const resolver = vi.fn<ExternalResolver>(() => Promise.reject(rejection))

    const tree = doc([
      {
        id: 'n1',
        type: 'product',
        props: { name: 'Widget', details: { sku: 'ODD' } },
        children: [],
      },
    ])

    const external = collectStaticExternalData(
      tree,
      testComponentRegistry,
      resolveActionFrom({ products: resolver }),
    )

    await expect(external.failures).resolves.toEqual([
      {
        resolver: 'products',
        nodeId: 'n1',
        fieldPath: 'details',
        message: '[object Object]',
      },
    ])
  })

  it('reuses the walk promises at render time for array items without __id', async () => {
    const resolver = vi.fn<ExternalResolver>((inputs) =>
      Promise.resolve(inputs.map(() => ({ price: 10, currency: 'EUR' }))),
    )
    const resolveAction = vi.fn(resolveActionFrom({ products: resolver }))

    const tree = doc([
      {
        id: 'n1',
        type: 'productList',
        props: {
          items: [
            { label: 'First', details: { sku: 'A-1' } },
            { label: 'Second', details: { sku: 'A-2' } },
          ],
        },
        children: [],
      },
    ])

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

    expect(screen.getByTestId('item-0')).toHaveTextContent('First: 10 EUR')
    expect(screen.getByTestId('item-1')).toHaveTextContent('Second: 10 EUR')
    expect(resolveAction).toHaveBeenCalledTimes(1)
    expect(resolver).toHaveBeenCalledTimes(1)
    await expect(external.failures).resolves.toEqual([])
  })

  it('settles the ledger without any render happening', async () => {
    const resolveAction: ResolveAction = (requests) =>
      Promise.resolve(
        requests.map(({ resolver, inputs }) =>
          resolver === 'products'
            ? { error: 'products offline' }
            : { data: inputs.map(() => []) },
        ),
      )

    const tree = doc([
      {
        id: 'n1',
        type: 'product',
        props: { name: 'Widget', details: { sku: 'OFF-1' } },
        children: [],
      },
      {
        id: 'rich-1',
        type: 'richasset',
        props: { body: richBodyWithAsset },
        children: [],
      },
    ])

    const external = collectStaticExternalData(
      tree,
      testComponentRegistry,
      resolveAction,
    )

    await expect(external.failures).resolves.toEqual([
      {
        resolver: 'products',
        nodeId: 'n1',
        fieldPath: 'details',
        message: 'products offline',
      },
    ])
  })
})
