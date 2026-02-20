import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'
import {
  defineComponent,
  defineResolver,
  field,
} from '@/lib/schema/cms'
import { createPageDocument, type SchemaRegistry } from './document'
import {
  buildResolverRegistry,
  createExternalDataStore,
  type ExternalResolver,
  type ExternalResolverRegistry,
} from './external-data'

const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string(),
  }),
})

const productsResolver = defineResolver({
  name: 'products',
  input: { sku: field.string({ label: 'SKU' }) },
  resolve: async () => null,
})

const imagesResolver = defineResolver({
  name: 'images',
  input: { id: field.string({ label: 'Image ID' }) },
  resolve: async () => null,
})

const linksResolver = defineResolver({
  name: 'links',
  input: { href: field.string({ label: 'URL' }) },
  resolve: async () => null,
})

const productSchema = defineComponent({
  type: 'product',
  props: field.object({
    name: field.string(),
    details: field.external(productsResolver),
  }),
})

const cardSchema = defineComponent({
  type: 'card',
  props: field.object({
    title: field.string(),
    image: field.external(imagesResolver),
    link: field.external(linksResolver),
  }),
})

const testRegistry = {
  text: textSchema,
  product: productSchema,
  card: cardSchema,
} satisfies SchemaRegistry

function setup(
  resolvers: ExternalResolverRegistry,
  debounceMs = 0,
  concurrency?: number,
) {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: testRegistry })
  const store = createExternalDataStore({
    doc,
    resolvers,
    debounceMs,
    concurrency,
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
      inputs.map((i) => ({ input: i.input, data: { price: 42 } })),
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
      [{ nodeId, path: ['details'], input: { sku: 'ABC-123' } }],
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )

    const entry = store.getFieldData(nodeId, 'details')
    expect(entry?.status).toBe('resolved')
    expect(entry?.data).toEqual({ price: 42 })
    expect(store.isFieldStale(nodeId, 'details')).toBe(false)
  })

  it('ignores nodes without external fields', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map((i) => ({ input: i.input, data: null })),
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
    expect(resolver.mock.calls[0][0][0].nodeId).toBe(productId)
  })

  it('batches multiple nodes into a single resolver call', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map((i) => ({ input: i.input, data: `resolved-${i.input.sku}` })),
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
      inputs.map((i) => ({
        input: i.input,
        data: { url: `https://img/${i.input.id}` },
      })),
    )
    const linkResolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map((i) => ({
        input: i.input,
        data: { resolved: `https://go/${i.input.href}` },
      })),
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
      inputs.map((i) => ({ input: i.input, data: 'resolved' })),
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
      inputs.map((i) => ({ input: i.input, data: 'ok' })),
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
      inputs.map((i) => ({ input: i.input, data: 'result' })),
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
      inputs.map((i) => ({ input: i.input, data: 'x' })),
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
      inputs.map((i) => ({ input: i.input, data: 'x' })),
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
        inputs.map((i) => ({ input: i.input, data: 'fresh' })),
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
        inputs.map((i) => ({
          input: i.input,
          data: { url: `https://img/${i.input.id}` },
        })),
      )
      const linkResolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => ({
          input: i.input,
          data: { resolved: i.input.href },
        })),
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
        inputs.map((i) => ({
          input: i.input,
          data: `price-for-${i.input.sku}`,
        })),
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
        inputs.map((i) => ({
          input: i.input,
          data: `price-for-${i.input.sku}`,
        })),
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
        inputs.map((i) => ({ input: i.input, data: 'ok' })),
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
        inputs.map((i) => ({ input: i.input, data: 'ok' })),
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
  })

  describe('abort signal', () => {
    it('passes an AbortSignal to the resolver', async () => {
      let receivedSignal: AbortSignal | undefined
      const resolver = vi.fn<ExternalResolver>(async (inputs, context) => {
        receivedSignal = context.signal
        return inputs.map((i) => ({ input: i.input, data: 'ok' }))
      })

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'X' },
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      expect(receivedSignal).toBeInstanceOf(AbortSignal)
      expect((receivedSignal as AbortSignal).aborted).toBe(false)
    })

    it('aborts previous signal when same resolver is called again', async () => {
      const signals: AbortSignal[] = []
      const resolver = vi.fn<ExternalResolver>(async (inputs, context) => {
        signals.push(context.signal)
        await new Promise((resolve) => setTimeout(resolve, 500))
        return inputs.map((i) => ({ input: i.input, data: 'ok' }))
      })

      const { doc, store } = setup({ products: resolver })

      const id1 = doc.addNode('root', 'product', {
        name: 'A',
        details: { sku: 'FIRST' },
      })

      store.fetchAll([id1])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      doc.updateNode(id1, { details: { sku: 'SECOND' } })
      store.refreshNode(id1)
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      expect(signals).toHaveLength(2)
      expect(signals[0].aborted).toBe(true)
      expect(signals[1].aborted).toBe(false)
    })

    it('aborts all signals on dispose', async () => {
      let receivedSignal: AbortSignal | undefined
      const resolver = vi.fn<ExternalResolver>(async (inputs, context) => {
        receivedSignal = context.signal
        await new Promise((resolve) => setTimeout(resolve, 1000))
        return inputs.map((i) => ({ input: i.input, data: 'ok' }))
      })

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'X' },
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      expect(receivedSignal).toBeInstanceOf(AbortSignal)
      expect((receivedSignal as AbortSignal).aborted).toBe(false)

      store.dispose()
      expect((receivedSignal as AbortSignal).aborted).toBe(true)
    })

    it('silently ignores AbortError from aborted resolver', async () => {
      const resolver = vi.fn<ExternalResolver>(async (_inputs, context) => {
        return new Promise((_resolve, reject) => {
          context.signal.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'))
          })
        })
      })

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'X' },
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      doc.updateNode(nodeId, { details: { sku: 'NEW' } })
      store.refreshNode(nodeId)
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      const entry = store.getFieldData(nodeId, 'details')
      expect(entry?.status).not.toBe('error')
    })
  })

  describe('buildResolverRegistry', () => {
    it('creates registry from per-item resolver definitions', async () => {
      const resolver = defineResolver({
        name: 'products',
        input: { sku: field.string() },
        resolve: async ({ sku }) => ({ price: sku.length * 10 }),
      })

      const registry = buildResolverRegistry(resolver)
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

    it('creates registry from batch (load) resolver definitions', async () => {
      const resolver = defineResolver({
        name: 'products',
        input: { sku: field.string() },
        load: async (inputs) =>
          inputs.map((i) => ({ price: i.sku.length * 10 })),
      })

      const registry = buildResolverRegistry(resolver)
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

      const resolver = defineResolver({
        name: 'products',
        input: { sku: field.string() },
        load: loadFn,
      })

      const registry = buildResolverRegistry(resolver)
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

    it('passes abort signal through to built resolver', async () => {
      let receivedSignal: AbortSignal | null = null
      const resolver = defineResolver({
        name: 'products',
        input: { sku: field.string() },
        resolve: async (_input, { signal }) => {
          receivedSignal = signal
          return { price: 0 }
        },
      })

      const registry = buildResolverRegistry(resolver)
      const { doc, store } = setup(registry)

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'X' },
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      expect(receivedSignal).toBeInstanceOf(AbortSignal)
    })

    it('combines multiple resolver definitions into one registry', async () => {
      const productsResolver = defineResolver({
        name: 'products',
        input: { sku: field.string() },
        resolve: async ({ sku }) => ({ price: sku.length }),
      })
      const imagesResolver = defineResolver({
        name: 'images',
        input: { id: field.string() },
        resolve: async ({ id }) => ({ url: `https://img/${id}` }),
      })

      const registry = buildResolverRegistry(productsResolver, imagesResolver)

      expect(registry).toHaveProperty('products')
      expect(registry).toHaveProperty('images')
    })
  })

  describe('store-level concurrency', () => {
    it('passes concurrency to resolver context', async () => {
      let receivedConcurrency: number | undefined

      const resolver = vi.fn<ExternalResolver>(async (inputs, context) => {
        receivedConcurrency = context.concurrency
        return inputs.map((i) => ({ input: i.input, data: 'ok' }))
      })

      const { doc, store } = setup({ products: resolver }, 0, 3)

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'X' },
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      expect(receivedConcurrency).toBe(3)
    })

    it('concurrency is undefined when not configured', async () => {
      let receivedConcurrency: number | undefined = 999

      const resolver = vi.fn<ExternalResolver>(async (inputs, context) => {
        receivedConcurrency = context.concurrency
        return inputs.map((i) => ({ input: i.input, data: 'ok' }))
      })

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'X' },
      })

      store.fetchAll([nodeId])
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(10)

      expect(receivedConcurrency).toBeUndefined()
    })

    it('store concurrency limits parallel resolve calls via defineResolver', async () => {
      let active = 0
      let maxActive = 0

      const resolver = defineResolver({
        name: 'products',
        input: { sku: field.string() },
        resolve: async ({ sku }) => {
          active++
          maxActive = Math.max(maxActive, active)
          await new Promise((r) => setTimeout(r, 10))
          active--
          return { price: sku.length }
        },
      })

      const registry = buildResolverRegistry(resolver)
      const { doc, store } = setup(registry, 0, 2)

      const ids = Array.from({ length: 5 }, (_, i) =>
        doc.addNode('root', 'product', {
          name: `P${i}`,
          details: { sku: `SKU-${i}` },
        }),
      )

      store.fetchAll(ids)
      vi.advanceTimersByTime(0)
      await vi.advanceTimersByTimeAsync(200)

      expect(maxActive).toBe(2)
      for (const id of ids) {
        expect(store.getFieldData(id, 'details')?.status).toBe('resolved')
      }
    })

    it('store concurrency also applies to refreshField', async () => {
      let receivedConcurrency: number | undefined

      const resolver = defineResolver({
        name: 'images',
        input: { id: field.string() },
        resolve: async ({ id }, ctx) => {
          receivedConcurrency = ctx.concurrency
          return { url: `https://img/${id}` }
        },
      })

      const registry = buildResolverRegistry(resolver)
      const { doc, store } = setup(registry, 0, 5)

      const cardId = doc.addNode('root', 'card', {
        title: 'Card',
        image: { id: 'img-1' },
        link: { href: '/home' },
      })

      store.refreshField(cardId, 'image')
      await vi.advanceTimersByTimeAsync(50)

      expect(receivedConcurrency).toBe(5)
    })
  })
})
