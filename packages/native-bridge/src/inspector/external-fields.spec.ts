import {
  type ExternalResolver,
  createExternalDataStore,
  createPageDocument,
} from '@rblocks/core/cms'
import { resolveActionFrom } from '@rblocks/core/internal/cms/__tests__/resolver-helpers.js'
import {
  productsInput,
  textSchema,
} from '@rblocks/core/internal/cms/__tests__/static-render-fixtures.jsx'
import { getFormSnapshot } from '@rblocks/core/internal/cms/renderer/props-cache.js'
import { defineComponent, field } from '@rblocks/core/schema'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'
import * as z from 'zod'

import {
  describedExternal,
  externalSchema,
  externalStatus,
  refreshExternal,
} from './external-fields.js'

const registry = {
  catalog: defineComponent({
    type: 'catalog',
    props: field.object({
      featured: field.external(productsInput).nullable(),
      items: field.array(
        field.object({ product: field.external(productsInput) }),
      ),
    }),
  }),
  teaser: defineComponent({
    type: 'teaser',
    props: field.object({
      content: field.discriminatedUnion('kind', [
        z.object({ kind: z.literal('text'), text: field.string() }),
        z.object({
          kind: z.literal('product'),
          product: field.external(productsInput),
        }),
      ]),
    }),
  }),
  text: textSchema,
}

const stores: { dispose: () => void }[] = []

afterEach(() => {
  for (const store of stores.splice(0)) store.dispose()
})

function setup(products: ExternalResolver) {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry })
  const store = createExternalDataStore({
    doc,
    resolve: resolveActionFrom({ products }),
  })
  stores.push(store)
  return { doc, store }
}

function catalog(products: ExternalResolver) {
  const { doc, store } = setup(products)
  const nodeId = doc.addNode('root', 'catalog', {
    featured: { sku: 'A' },
    items: [{ product: { sku: 'B' } }],
  })
  const schema = externalSchema(doc, nodeId)
  if (!schema) throw new Error('The catalog has external fields')
  return { doc, store, nodeId, schema }
}

const priced: ExternalResolver = async (inputs) =>
  inputs.map((input) => `price-for-${(input as { sku: string }).sku}`)

async function flush() {
  await vi.advanceTimersByTimeAsync(10)
}

describe('externalSchema', () => {
  it('is null for a node without external fields', () => {
    const { doc } = setup(priced)
    expect(
      externalSchema(doc, doc.addNode('root', 'text', { content: 'Hi' })),
    ).toBeNull()
    expect(externalSchema(doc, 'missing')).toBeNull()
  })
})

describe('externalStatus', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('reports each field by its protocol path and what went stale', async () => {
    const { doc, store, nodeId, schema } = catalog(priced)
    store.fetchAll([nodeId])
    expect(externalStatus(doc, store, nodeId, schema).fields).toContainEqual({
      path: ['items', 0, 'product'],
      status: 'loading',
    })
    store.observe({ debounceMs: 0 })
    await flush()

    doc.updateNode(nodeId, { featured: { sku: 'C' } })
    expect(externalStatus(doc, store, nodeId, schema)).toEqual({
      nodeId,
      inScope: true,
      fields: [
        { path: ['featured'], status: 'resolved' },
        { path: ['items', 0, 'product'], status: 'resolved' },
      ],
      stale: [['featured']],
      items: [{ path: ['items', 0], id: expect.any(String) }],
    })
  })

  it('names each list item on a reported path by its __id', async () => {
    const { doc, store, nodeId, schema } = catalog(priced)
    doc.updateNode(nodeId, {
      items: [{ product: { sku: 'B' } }, { product: { sku: 'C' } }],
    })
    store.fetchAll([nodeId])
    await flush()
    const items = getFormSnapshot(doc.getNodeProps(nodeId))?.['items'] as {
      __id: string
    }[]
    expect(externalStatus(doc, store, nodeId, schema).items).toEqual(
      items.map(({ __id }, i) => ({ path: ['items', i], id: __id })),
    )
  })

  it('leaves out an array item removed since it loaded', async () => {
    const { doc, store, nodeId, schema } = catalog(priced)
    store.fetchAll([nodeId])
    await flush()
    doc.updateNode(nodeId, { items: [] })
    expect(externalStatus(doc, store, nodeId, schema).fields).toEqual([
      { path: ['featured'], status: 'resolved' },
    ])
  })

  it('carries the message of a failed load', async () => {
    const { doc, store, nodeId, schema } = catalog(async () => {
      throw new Error('The service timed out')
    })
    store.fetchAll([nodeId])
    await flush()
    expect(externalStatus(doc, store, nodeId, schema).fields).toContainEqual({
      path: ['featured'],
      status: 'error',
      error: 'The service timed out',
    })
  })

  it('drops a failed field once its input is cleared', async () => {
    const { doc, store, nodeId, schema } = catalog(async () => {
      throw new Error('The service timed out')
    })
    store.observe({ debounceMs: 0 })
    store.fetchAll([nodeId])
    await flush()
    doc.updateNode(nodeId, { featured: null })
    expect(externalStatus(doc, store, nodeId, schema).fields).toEqual([
      {
        path: ['items', 0, 'product'],
        status: 'error',
        error: 'The service timed out',
      },
    ])
  })

  it('is out of scope while no field has an input', () => {
    const { doc, store, nodeId, schema } = catalog(priced)
    doc.updateNode(nodeId, { featured: null, items: [] })
    expect(externalStatus(doc, store, nodeId, schema)).toEqual({
      nodeId,
      inScope: false,
      fields: [],
      stale: [],
      items: [],
    })
  })

  it('is out of scope when the chosen option has no external field', () => {
    const { doc, store } = setup(priced)
    const nodeId = doc.addNode('root', 'teaser', {
      content: { kind: 'text', text: 'Hello' },
    })
    const schema = externalSchema(doc, nodeId)
    if (!schema) throw new Error('The teaser has external fields')
    expect(externalStatus(doc, store, nodeId, schema).inScope).toBe(false)
  })
})

describe('describedExternal', () => {
  it('is the report of a node with external fields on a page with a store', () => {
    const { doc, store, nodeId, schema } = catalog(priced)
    expect(describedExternal(doc, store, nodeId)).toEqual(
      externalStatus(doc, store, nodeId, schema),
    )
  })

  it('is undefined without a store and for a node without external fields', () => {
    const { doc, store, nodeId } = catalog(priced)
    expect(describedExternal(doc, undefined, nodeId)).toBeUndefined()
    const text = doc.addNode('root', 'text', { content: 'Hi' })
    expect(describedExternal(doc, store, text)).toBeUndefined()
  })
})

describe('refreshExternal', () => {
  it('refreshes the node or the field at a dotted path', () => {
    const { doc, store, nodeId } = catalog(priced)
    const refreshNode = vi.spyOn(store, 'refreshNode').mockReturnValue()
    const refreshField = vi
      .spyOn(store, 'refreshField')
      .mockImplementation(async () => {})
    expect(refreshExternal(doc, store, nodeId, null)).toEqual({})
    expect(refreshNode).toHaveBeenCalledWith(nodeId)
    refreshExternal(doc, store, nodeId, ['items', 0, 'product'])
    expect(refreshField).toHaveBeenCalledWith(nodeId, 'items.0.product')
  })

  it('finds no node that is gone', () => {
    const { doc, store } = catalog(priced)
    expect(() => refreshExternal(doc, store, 'missing', null)).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    )
  })
})
