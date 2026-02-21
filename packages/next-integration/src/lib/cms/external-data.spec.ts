import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'
import {
  defineComponent,
  defineResolver,
  defineResolverInput,
  field,
} from '@/lib/schema/cms'
import { createPageDocument, type SchemaRegistry } from './document'
import {
  createExternalDataStore,
  type ExternalResolver,
  type ExternalResolverRegistry,
  type ResolveAction,
} from './external-data'

const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string(),
  }),
})

const productsInput = defineResolverInput<null>()({
  name: 'products',
  input: { sku: field.string({ label: 'SKU' }) },
})

const imagesInput = defineResolverInput<null>()({
  name: 'images',
  input: { id: field.string({ label: 'Image ID' }) },
})

const linksInput = defineResolverInput<null>()({
  name: 'links',
  input: { href: field.string({ label: 'URL' }) },
})

const productSchema = defineComponent({
  type: 'product',
  props: field.object({
    name: field.string(),
    details: field.external(productsInput),
  }),
})

const cardSchema = defineComponent({
  type: 'card',
  props: field.object({
    title: field.string(),
    image: field.external(imagesInput),
    link: field.external(linksInput),
  }),
})

const catalogSchema = defineComponent({
  type: 'catalog',
  props: field.object({
    title: field.string(),
    items: field.array(
      field.object({
        product: field.external(productsInput),
      }),
    ),
  }),
})

const testRegistry = {
  text: textSchema,
  product: productSchema,
  card: cardSchema,
  catalog: catalogSchema,
} satisfies SchemaRegistry

function resolveActionFrom(
  resolvers: Record<string, ExternalResolver> | ExternalResolverRegistry,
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

function setup(
  resolvers: Record<string, ExternalResolver> | ExternalResolverRegistry,
  debounceMs = 0,
) {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: testRegistry })
  const store = createExternalDataStore({
    doc,
    resolve: resolveActionFrom(resolvers),
    debounceMs,
  })
  return { ydoc, doc, store }
}

describe('ExternalDataStore', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('fetches external data for a node on fetchAll', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ price: 42 })),
    )

    const { doc, store } = setup({ products: resolver })

    const nodeId = doc.addNode('root', 'product', {
      name: 'Widget',
      details: { sku: 'ABC-123' },
    })

    store.fetchAll([nodeId])
    vi.advanceTimersByTime(0)
    await vi.advanceTimersByTimeAsync(10)

    expect(resolver).toHaveBeenCalledOnce()
    expect(resolver).toHaveBeenCalledWith(
      [{ sku: 'ABC-123' }],
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )

    const entry = store.getFieldData(nodeId, 'details')
    expect(entry?.status).toBe('resolved')
    expect(entry?.data).toEqual({ price: 42 })
    expect(store.isFieldStale(nodeId, 'details')).toBe(false)
  })

  it('ignores nodes without external fields', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => null),
    )

    const { doc, store } = setup({ products: resolver })

    const textId = doc.addNode('root', 'text', { content: 'hello' })
    const productId = doc.addNode('root', 'product', {
      name: 'Widget',
      details: { sku: 'X' },
    })

    store.fetchAll([textId, productId])
    vi.advanceTimersByTime(0)
    await vi.advanceTimersByTimeAsync(10)

    expect(resolver).toHaveBeenCalledOnce()
    expect(resolver.mock.calls[0][0]).toHaveLength(1)
    expect(resolver.mock.calls[0][0][0]).toEqual({ sku: 'X' })
  })

  it('batches multiple nodes into a single resolver call', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map((i) => `resolved-${i.sku}`),
    )

    const { doc, store } = setup({ products: resolver })

    const id1 = doc.addNode('root', 'product', {
      name: 'A',
      details: { sku: 'SKU-1' },
    })
    const id2 = doc.addNode('root', 'product', {
      name: 'B',
      details: { sku: 'SKU-2' },
    })

    store.fetchAll([id1, id2])
    vi.advanceTimersByTime(0)
    await vi.advanceTimersByTimeAsync(10)

    expect(resolver).toHaveBeenCalledOnce()
    expect(resolver.mock.calls[0][0]).toHaveLength(2)

    expect(store.getFieldData(id1, 'details')?.data).toBe('resolved-SKU-1')
    expect(store.getFieldData(id2, 'details')?.data).toBe('resolved-SKU-2')
  })

  it('groups by resolver when a node has multiple external fields', async () => {
    const imageResolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map((i) => ({ url: `https://img/${i.id}` })),
    )
    const linkResolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map((i) => ({ resolved: `https://go/${i.href}` })),
    )

    const { doc, store } = setup({
      images: imageResolver,
      links: linkResolver,
    })

    const cardId = doc.addNode('root', 'card', {
      title: 'My Card',
      image: { id: 'img-1' },
      link: { href: '/about' },
    })

    store.fetchAll([cardId])
    vi.advanceTimersByTime(0)
    await vi.advanceTimersByTimeAsync(10)

    expect(imageResolver).toHaveBeenCalledOnce()
    expect(linkResolver).toHaveBeenCalledOnce()

    expect(store.getFieldData(cardId, 'image')?.data).toEqual({
      url: 'https://img/img-1',
    })
    expect(store.getFieldData(cardId, 'link')?.data).toEqual({
      resolved: 'https://go//about',
    })
  })

  it('notifies subscribers when data changes', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => 'resolved'),
    )

    const { doc, store } = setup({ products: resolver })

    const nodeId = doc.addNode('root', 'product', {
      name: 'Widget',
      details: { sku: 'ABC' },
    })

    const listener = vi.fn()
    store.subscribe(nodeId, listener)

    store.fetchAll([nodeId])
    vi.advanceTimersByTime(0)
    await vi.advanceTimersByTimeAsync(10)

    expect(listener).toHaveBeenCalled()
  })

  it('handles resolver errors gracefully', async () => {
    const resolver = vi.fn<ExternalResolver>(async () => {
      throw new Error('Network error')
    })

    const { doc, store } = setup({ products: resolver })

    const nodeId = doc.addNode('root', 'product', {
      name: 'Widget',
      details: { sku: 'FAIL' },
    })

    store.fetchAll([nodeId])
    vi.advanceTimersByTime(0)
    await vi.advanceTimersByTimeAsync(10)

    const entry = store.getFieldData(nodeId, 'details')
    expect(entry?.status).toBe('error')
    expect(entry?.error).toBeInstanceOf(Error)
    expect((entry?.error as Error).message).toBe('Network error')
  })

  it('reports error when resolver is not registered', async () => {
    const { doc, store } = setup({})

    const nodeId = doc.addNode('root', 'product', {
      name: 'Widget',
      details: { sku: 'X' },
    })

    store.fetchAll([nodeId])
    vi.advanceTimersByTime(0)
    await vi.advanceTimersByTimeAsync(10)

    const entry = store.getFieldData(nodeId, 'details')
    expect(entry?.status).toBe('error')
    expect((entry?.error as Error).message).toBe(
      'Resolver "products" not found',
    )
  })

  it('debounces rapid fetch requests', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => 'ok'),
    )

    const { doc, store } = setup({ products: resolver }, 100)

    const id1 = doc.addNode('root', 'product', {
      name: 'A',
      details: { sku: '1' },
    })
    const id2 = doc.addNode('root', 'product', {
      name: 'B',
      details: { sku: '2' },
    })

    store.fetchAll([id1])
    store.fetchAll([id2])

    expect(resolver).not.toHaveBeenCalled()

    vi.advanceTimersByTime(100)
    await vi.advanceTimersByTimeAsync(10)

    expect(resolver).toHaveBeenCalledOnce()
    expect(resolver.mock.calls[0][0]).toHaveLength(2)
  })

  it('skips re-fetching when input has not changed', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => 'result'),
    )

    const { doc, store } = setup({ products: resolver })

    const nodeId = doc.addNode('root', 'product', {
      name: 'Widget',
      details: { sku: 'SAME' },
    })

    store.fetchAll([nodeId])
    vi.advanceTimersByTime(0)
    await vi.advanceTimersByTimeAsync(10)
    expect(resolver).toHaveBeenCalledOnce()

    store.fetchAll([nodeId])
    vi.advanceTimersByTime(0)
    await vi.advanceTimersByTimeAsync(10)
    expect(resolver).toHaveBeenCalledOnce()
  })

  it('unsubscribe stops notifications', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => 'x'),
    )

    const { doc, store } = setup({ products: resolver })

    const nodeId = doc.addNode('root', 'product', {
      name: 'W',
      details: { sku: 'Z' },
    })

    const listener = vi.fn()
    const unsub = store.subscribe(nodeId, listener)
    unsub()

    store.fetchAll([nodeId])
    vi.advanceTimersByTime(0)
    await vi.advanceTimersByTimeAsync(10)

    expect(listener).not.toHaveBeenCalled()
  })

  it('dispose cleans up everything', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => 'x'),
    )

    const { doc, store } = setup({ products: resolver }, 100)

    const nodeId = doc.addNode('root', 'product', {
      name: 'W',
      details: { sku: 'Z' },
    })

    store.fetchAll([nodeId])
    store.dispose()

    vi.advanceTimersByTime(100)
    await vi.advanceTimersByTimeAsync(10)

    expect(resolver).not.toHaveBeenCalled()
    expect(store.getNodeExternalData(nodeId)).toBeUndefined()
  })

  describe('refreshNode', () => {
    it('re-fetches even when input has not changed', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'fresh'),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'SAME' },
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)
      expect(resolver).toHaveBeenCalledOnce()

      store.refreshNode(nodeId)
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)
      expect(resolver).toHaveBeenCalledTimes(2)
    })
  })

  describe('refreshField', () => {
    it('re-fetches a single field by path', async () => {
      const imageResolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => ({ url: `https://img/${i.id}` })),
      )
      const linkResolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => ({ resolved: i.href })),
      )

      const { doc, store } = setup({
        images: imageResolver,
        links: linkResolver,
      })

      const cardId = doc.addNode('root', 'card', {
        title: 'Card',
        image: { id: 'img-1' },
        link: { href: '/home' },
      })

      store.fetchAll([cardId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      expect(imageResolver).toHaveBeenCalledOnce()
      expect(linkResolver).toHaveBeenCalledOnce()

      store.refreshField(cardId, 'image')
      await vi.advanceTimersByTimeAsync(10)

      expect(imageResolver).toHaveBeenCalledTimes(2)
      expect(linkResolver).toHaveBeenCalledOnce()
    })
  })

  describe('stale detection', () => {
    it('marks data as stale when input changes after fetch', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `price-for-${i.sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'V1' },
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      expect(store.isFieldStale(nodeId, 'details')).toBe(false)

      doc.updateNode(nodeId, { details: { sku: 'V2' } })

      expect(store.isFieldStale(nodeId, 'details')).toBe(true)
      expect(store.getFieldData(nodeId, 'details')?.data).toBe('price-for-V1')
    })

    it('clears stale flag after refreshNode', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `price-for-${i.sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'V1' },
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      doc.updateNode(nodeId, { details: { sku: 'V2' } })
      expect(store.isFieldStale(nodeId, 'details')).toBe(true)

      store.refreshNode(nodeId)
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      expect(store.isFieldStale(nodeId, 'details')).toBe(false)
      expect(store.getFieldData(nodeId, 'details')?.data).toBe('price-for-V2')
    })

    it('is not stale when input has not changed', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'ok'),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'SAME' },
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      expect(store.isFieldStale(nodeId, 'details')).toBe(false)
    })

    it('does not auto-refetch when input changes', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'ok'),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'V1' },
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)
      expect(resolver).toHaveBeenCalledOnce()

      doc.updateNode(nodeId, { details: { sku: 'V2' } })
      vi.advanceTimersByTime(1000)
      await vi.advanceTimersByTimeAsync(100)

      expect(resolver).toHaveBeenCalledOnce()
    })

    it('detects stale data for array external fields', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `data-for-${i.sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'catalog', {
        title: 'Catalog',
        items: [{ product: { sku: 'A' } }, { product: { sku: 'B' } }],
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      expect(store.getFieldData(nodeId, 'items.0.product')?.data).toBe(
        'data-for-A',
      )
      expect(store.getFieldData(nodeId, 'items.1.product')?.data).toBe(
        'data-for-B',
      )
      expect(store.isFieldStale(nodeId, 'items.0.product')).toBe(false)
      expect(store.isFieldStale(nodeId, 'items.1.product')).toBe(false)

      doc.updateNode(nodeId, {
        items: [{ product: { sku: 'A-changed' } }, { product: { sku: 'B' } }],
      })

      expect(store.isFieldStale(nodeId, 'items.0.product')).toBe(true)
      expect(store.isFieldStale(nodeId, 'items.1.product')).toBe(false)
    })

    it('refreshField works for array external fields', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `data-for-${i.sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'catalog', {
        title: 'Catalog',
        items: [{ product: { sku: 'A' } }, { product: { sku: 'B' } }],
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      doc.updateNode(nodeId, {
        items: [{ product: { sku: 'A-v2' } }, { product: { sku: 'B' } }],
      })

      store.refreshField(nodeId, 'items.0.product')
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      expect(store.getFieldData(nodeId, 'items.0.product')?.data).toBe(
        'data-for-A-v2',
      )
      expect(store.isFieldStale(nodeId, 'items.0.product')).toBe(false)
    })
  })

  describe('stale generation tracking', () => {
    it('discards results from stale resolve calls', async () => {
      let callCount = 0
      const resolve: ResolveAction = async (requests) =>
        Promise.all(
          requests.map(async ({ inputs }) => {
            callCount++
            if (callCount === 1) {
              await new Promise((r) => setTimeout(r, 500))
              return { data: inputs.map(() => 'stale-result') }
            }
            return { data: inputs.map(() => 'fresh-result') }
          }),
        )

      const ydoc = new Y.Doc()
      const doc = createPageDocument({ ydoc, registry: testRegistry })
      const store = createExternalDataStore({ doc, resolve, debounceMs: 0 })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'V1' },
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      doc.updateNode(nodeId, { details: { sku: 'V2' } })
      store.refreshNode(nodeId)
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      vi.advanceTimersByTime(500)
      await vi.advanceTimersByTimeAsync(10)

      const entry = store.getFieldData(nodeId, 'details')
      expect(entry?.data).toBe('fresh-result')
    })
  })

  describe('inline resolver registry', () => {
    it('works with per-item resolver adapter in inline registry', async () => {
      const input = defineResolverInput<{ price: number }>()({
        name: 'products',
        input: { sku: field.string() },
      })
      const resolver = defineResolver(input, {
        resolve: async ({ sku }) => ({ price: sku.length * 10 }),
      })

      const registry: ExternalResolverRegistry = {
        [resolver.name]: resolver.adapter,
      }
      const { doc, store } = setup(registry)

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'ABC' },
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      const entry = store.getFieldData(nodeId, 'details')
      expect(entry?.status).toBe('resolved')
      expect(entry?.data).toEqual({ price: 30 })
    })

    it('works with batch (load) resolver adapter in inline registry', async () => {
      const input = defineResolverInput<{ price: number }>()({
        name: 'products',
        input: { sku: field.string() },
      })
      const resolver = defineResolver(input, {
        load: async (inputs) =>
          inputs.map((i) => ({ price: i.sku.length * 10 })),
      })

      const registry: ExternalResolverRegistry = {
        [resolver.name]: resolver.adapter,
      }
      const { doc, store } = setup(registry)

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'ABCD' },
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      const entry = store.getFieldData(nodeId, 'details')
      expect(entry?.status).toBe('resolved')
      expect(entry?.data).toEqual({ price: 40 })
    })

    it('batch resolver receives all inputs in a single call', async () => {
      const loadFn = vi.fn(async (inputs: { sku: string }[]) =>
        inputs.map((i) => ({ price: i.sku.length })),
      )

      const input = defineResolverInput<{ price: number }>()({
        name: 'products',
        input: { sku: field.string() },
      })
      const resolver = defineResolver(input, { load: loadFn })

      const registry: ExternalResolverRegistry = {
        [resolver.name]: resolver.adapter,
      }
      const { doc, store } = setup(registry)

      const id1 = doc.addNode('root', 'product', {
        name: 'A',
        details: { sku: 'ABC' },
      })
      const id2 = doc.addNode('root', 'product', {
        name: 'B',
        details: { sku: 'XY' },
      })

      store.fetchAll([id1, id2])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      expect(loadFn).toHaveBeenCalledOnce()
      expect(loadFn.mock.calls[0][0]).toEqual([{ sku: 'ABC' }, { sku: 'XY' }])

      expect(store.getFieldData(id1, 'details')?.data).toEqual({ price: 3 })
      expect(store.getFieldData(id2, 'details')?.data).toEqual({ price: 2 })
    })

    it('combines multiple resolver definitions into one registry', () => {
      const pInput = defineResolverInput<{ price: number }>()({
        name: 'products',
        input: { sku: field.string() },
      })
      const pResolver = defineResolver(pInput, {
        resolve: async ({ sku }) => ({ price: sku.length }),
      })

      const iInput = defineResolverInput<{ url: string }>()({
        name: 'images',
        input: { id: field.string() },
      })
      const iResolver = defineResolver(iInput, {
        resolve: async ({ id }) => ({ url: `https://img/${id}` }),
      })

      const registry: ExternalResolverRegistry = {
        [pResolver.name]: pResolver.adapter,
        [iResolver.name]: iResolver.adapter,
      }

      expect(registry).toHaveProperty('products')
      expect(registry).toHaveProperty('images')
    })
  })
})
