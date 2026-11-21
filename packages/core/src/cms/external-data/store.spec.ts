// fallow-ignore-file code-duplication
// small fixtures and schemas kept inline for spec isolation

import {
  afterEach,
  assertType,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import * as Y from 'yjs'
import * as z from 'zod'

import {
  type PropsOf,
  defineComponent,
  defineResolver,
  defineResolverInput,
  field,
  resolveError,
} from '#schema'

import { resolveActionFrom } from '../__tests__/resolver-helpers.js'
import { type SchemaRegistry, createPageDocument } from '../document.js'
import {
  type ExternalPreview,
  type ExternalResolver,
  type ResolveAction,
  createExternalDataStore,
} from './index.js'

interface ClockData {
  time: string
  timezone: string
  offset: number
}

const clockInput = defineResolverInput<ClockData>()({
  name: 'clock',
  input: field.object({ timezone: field.string({ label: 'Timezone' }) }),
})

interface ImageMetaData {
  alt: string
  width: number
  height: number
}

const imageMetaInput = defineResolverInput<ImageMetaData>()({
  name: 'imageMeta',
  input: field.object({ url: field.string({ label: 'Image URL' }) }),
})

const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string(),
  }),
})

const productsInput = defineResolverInput<null>()({
  name: 'products',
  input: field.object({ sku: field.string({ label: 'SKU' }) }),
})

const imagesInput = defineResolverInput<null>()({
  name: 'images',
  input: field.object({ id: field.string({ label: 'Image ID' }) }),
})

const linksInput = defineResolverInput<null>()({
  name: 'links',
  input: field.object({ href: field.string({ label: 'URL' }) }),
})

const placedInput = defineResolverInput<null>()({
  name: 'placed',
  input: field.object({
    $asset: field.boolean({ label: 'Marker' }),
    id: field.string({ label: 'Asset ID' }),
  }),
})

const placementSchema = defineComponent({
  type: 'placement',
  props: field.object({
    image: field.external(placedInput),
    link: field.external(linksInput),
  }),
})

const productSchema = defineComponent({
  type: 'product',
  props: field.object({
    name: field.string(),
    details: field.external(productsInput),
  }),
})

const clearableSchema = defineComponent({
  type: 'clearable',
  props: field.object({
    details: field.external(productsInput).nullable(),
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

const multiLevelSchema = defineComponent({
  type: 'multiLevel',
  props: field.object({
    title: field.string(),
    cover: field.external(imageMetaInput),
    meta: field.object({
      clock: field.external(clockInput),
    }),
    gallery: field.array(
      field.object({
        image: field.external(imageMetaInput),
      }),
    ),
  }),
})

const alwaysRefetchSchema = defineComponent({
  type: 'alwaysRefetch',
  props: field.object({
    name: field.string(),
    details: field.external(productsInput, { refetch: 'always' }),
  }),
})

const containerSchema = defineComponent({
  type: 'container',
  props: field.object({
    title: field.string(),
  }),
  slots: {
    children: { label: 'Children' },
  },
})

const containerWithDefaultsSchema = defineComponent({
  type: 'containerWithDefaults',
  props: field.object({
    title: field.string(),
  }),
  defaultValues: () => ({ title: 'Default' }),
  slots: {
    children: { label: 'Children' },
  },
  defaultSlots: {
    children: [
      {
        type: 'product',
        props: { name: 'Default Product', details: { sku: 'DEFAULT-SKU' } },
      },
    ],
  },
})

const unionSchema = defineComponent({
  type: 'union',
  props: field.object({
    content: field.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('static'),
        text: field.string(),
      }),
      z.object({
        kind: z.literal('product'),
        product: field.external(productsInput),
      }),
    ]),
  }),
})

const unionAlwaysSchema = defineComponent({
  type: 'unionAlways',
  props: field.object({
    content: field.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('static'),
        text: field.string(),
      }),
      z.object({
        kind: z.literal('product'),
        product: field.external(productsInput, { refetch: 'always' }),
      }),
    ]),
  }),
})

const unionArraySchema = defineComponent({
  type: 'unionArray',
  props: field.object({
    heading: field.string(),
    blocks: field.array(
      field.union([
        field.object({
          text: field.string(),
        }),
        field.object({
          image: field.external(imagesInput),
        }),
        field.object({
          product: field.external(productsInput),
        }),
      ]),
    ),
  }),
})

const videosInput = defineResolverInput<null>()({
  name: 'videos',
  input: field.object({ id: field.string({ label: 'Video ID' }) }),
})

const mediaSwitchSchema = defineComponent({
  type: 'mediaSwitch',
  props: field.object({
    content: field.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('image'),
        media: field.external(imagesInput),
      }),
      z.object({
        kind: z.literal('video'),
        media: field.external(videosInput),
      }),
    ]),
  }),
})

const mediaPairSchema = defineComponent({
  type: 'mediaPair',
  props: field.object({
    content: field.discriminatedUnion('kind', [
      z.object({ kind: z.literal('a'), media: field.external(imagesInput) }),
      z.object({ kind: z.literal('b'), media: field.external(imagesInput) }),
    ]),
  }),
})

const mediaKindsSchema = defineComponent({
  type: 'mediaKinds',
  props: field.object({
    content: field.discriminatedUnion('kind', [
      z.object({
        kind: z.literal(['image', 'photo']),
        media: field.external(imagesInput),
      }),
      z.object({
        kind: z.literal('video'),
        media: field.external(videosInput),
      }),
    ]),
  }),
})

const discriminatedArraySchema = defineComponent({
  type: 'discriminatedArray',
  props: field.object({
    blocks: field.array(
      field.discriminatedUnion('kind', [
        z.object({
          kind: z.literal('image'),
          media: field.external(imagesInput),
        }),
        z.object({
          kind: z.literal('product'),
          media: field.external(productsInput),
        }),
      ]),
    ),
  }),
})

const selectiveSchema = defineComponent({
  type: 'selective',
  props: field.object({
    details: field.external(productsInput, {
      select: (resolved) => {
        if (resolved === 'bad') throw new Error('select failed')
        return `selected:${String(resolved)}`
      },
    }),
  }),
})

const offerInput = defineResolverInput<null>()({
  name: 'offer',
  input: field.object({
    hotels: field.array(field.string()),
    stay: field.object({ nights: field.number() }),
  }),
})

const offerSchema = defineComponent({
  type: 'offer',
  props: field.object({ offer: field.external(offerInput) }),
})

const testRegistry = {
  text: textSchema,
  offer: offerSchema,
  product: productSchema,
  clearable: clearableSchema,
  card: cardSchema,
  catalog: catalogSchema,
  multiLevel: multiLevelSchema,
  alwaysRefetch: alwaysRefetchSchema,
  container: containerSchema,
  containerWithDefaults: containerWithDefaultsSchema,
  union: unionSchema,
  unionAlways: unionAlwaysSchema,
  unionArray: unionArraySchema,
  discriminatedArray: discriminatedArraySchema,
  mediaSwitch: mediaSwitchSchema,
  mediaKinds: mediaKindsSchema,
  mediaPair: mediaPairSchema,
  selective: selectiveSchema,
  placement: placementSchema,
} satisfies SchemaRegistry

function setup(
  resolvers: Record<string, ExternalResolver>,
  previews?: Record<string, ExternalPreview>,
) {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: testRegistry })
  const store = createExternalDataStore({
    doc,
    resolve: resolveActionFrom(resolvers),
    previews,
  })
  return { ydoc, doc, store }
}

async function flush() {
  await vi.advanceTimersByTimeAsync(10)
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
    await flush()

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

  it('hands nested arrays and objects of an input to the resolver as plain data', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => null),
    )
    const { doc, store } = setup({ offer: resolver })
    const nodeId = doc.addNode('root', 'offer', {
      offer: { hotels: ['caldera', 'blue'], stay: { nights: 3 } },
    })

    store.fetchAll([nodeId])
    await flush()

    expect(resolver.mock.calls[0]?.[0]).toStrictEqual([
      { hotels: ['caldera', 'blue'], stay: { nights: 3 } },
    ])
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
    await flush()

    expect(resolver).toHaveBeenCalledOnce()
    expect(resolver.mock.calls[0]![0]).toHaveLength(1)
    expect(resolver.mock.calls[0]![0][0]).toEqual({ sku: 'X' })
  })

  it('batches multiple nodes into a single resolver call', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map((i) => `resolved-${(i as { sku: string }).sku}`),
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
    await flush()

    expect(resolver).toHaveBeenCalledOnce()
    expect(resolver.mock.calls[0]![0]).toHaveLength(2)

    expect(store.getFieldData(id1, 'details')?.data).toBe('resolved-SKU-1')
    expect(store.getFieldData(id2, 'details')?.data).toBe('resolved-SKU-2')
  })

  it('groups by resolver when a node has multiple external fields', async () => {
    const imageResolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map((i) => ({ url: `https://img/${(i as { id: string }).id}` })),
    )
    const linkResolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map((i) => ({
        resolved: `https://go/${(i as { href: string }).href}`,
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
    await flush()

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
    await flush()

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
    await flush()

    const entry = store.getFieldData(nodeId, 'details')
    expect(entry?.status).toBe('error')
    expect(entry?.error).toBeInstanceOf(Error)
    expect((entry?.error as Error)?.message).toBe('Network error')
  })

  it('reports error when resolver is not registered', async () => {
    const { doc, store } = setup({})

    const nodeId = doc.addNode('root', 'product', {
      name: 'Widget',
      details: { sku: 'X' },
    })

    store.fetchAll([nodeId])
    await flush()

    const entry = store.getFieldData(nodeId, 'details')
    expect(entry?.status).toBe('error')
    expect((entry?.error as Error)?.message).toBe(
      'Resolver "products" not found',
    )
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
    await flush()
    expect(resolver).toHaveBeenCalledOnce()

    store.fetchAll([nodeId])
    await flush()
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
    await flush()

    expect(listener).not.toHaveBeenCalled()
  })

  it('dispose stops pending fetches', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => 'x'),
    )

    const { doc, store } = setup({ products: resolver })

    const nodeId = doc.addNode('root', 'product', {
      name: 'W',
      details: { sku: 'Z' },
    })

    store.fetchAll([nodeId])
    store.dispose()
    await flush()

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
      await flush()
      expect(resolver).toHaveBeenCalledOnce()

      store.refreshNode(nodeId)
      await flush()
      expect(resolver).toHaveBeenCalledTimes(2)
    })

    it('marks only the explicit refresh for the resolver', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'fresh'),
      )
      const { doc, store } = setup({ products: resolver })
      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'SAME' },
      })

      store.fetchAll([nodeId])
      await flush()
      expect(resolver.mock.lastCall?.[1].refresh).toBeUndefined()

      store.refreshNode(nodeId)
      await flush()
      expect(resolver.mock.lastCall?.[1].refresh).toBe(true)
    })
  })

  describe('resolveField', () => {
    it('returns the data for another input without touching the field', async () => {
      const imageResolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) =>
          (i as { id: string }).id === 'gone'
            ? resolveError('Image gone')
            : { url: `https://img/${(i as { id: string }).id}` },
        ),
      )
      const { doc, store } = setup({
        images: imageResolver,
        links: async (inputs) => inputs.map(() => null),
      })
      const cardId = doc.addNode('root', 'card', {
        title: 'Card',
        image: { id: 'img-1' },
        link: { href: '/home' },
      })
      store.fetchAll([cardId])
      await flush()

      await expect(
        store.resolveField(cardId, 'image', { id: 'img-2' }),
      ).resolves.toEqual({ url: 'https://img/img-2' })
      await expect(
        store.resolveField(cardId, 'image', { id: 'gone' }),
      ).rejects.toThrow('Image gone')
      expect(store.getFieldData(cardId, 'image')?.data).toEqual({
        url: 'https://img/img-1',
      })
    })
  })

  describe('refreshField', () => {
    it('re-fetches a single field by path', async () => {
      const imageResolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => ({ url: `https://img/${(i as { id: string }).id}` })),
      )
      const linkResolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => ({ resolved: (i as { href: string }).href })),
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
      await flush()

      expect(imageResolver).toHaveBeenCalledOnce()
      expect(linkResolver).toHaveBeenCalledOnce()

      store.refreshField(cardId, 'image')
      await flush()

      expect(imageResolver).toHaveBeenCalledTimes(2)
      expect(linkResolver).toHaveBeenCalledOnce()
    })

    // A record can change while every stored input stays the same.
    describe('refreshResolver', () => {
      function twoCards() {
        const imageResolver = vi.fn<ExternalResolver>(async (inputs) =>
          inputs.map((i) => ({
            url: `https://img/${(i as { id: string }).id}`,
          })),
        )
        const linkResolver = vi.fn<ExternalResolver>(async (inputs) =>
          inputs.map((i) => ({ resolved: (i as { href: string }).href })),
        )
        const { doc, store } = setup({
          placed: imageResolver,
          links: linkResolver,
        })
        for (const id of ['img-1', 'img-2']) {
          doc.addNode('root', 'placement', {
            image: { $asset: true, id },
            link: { href: '/home' },
          })
        }
        return { store, imageResolver, linkResolver }
      }

      it('re-fetches one resolver on the nodes referencing the key', async () => {
        const { store, imageResolver, linkResolver } = twoCards()

        store.fetchAll()
        await flush()
        expect(imageResolver).toHaveBeenCalledOnce()
        expect(linkResolver).toHaveBeenCalledOnce()

        store.refreshResolver('placed', 'asset:img-2')
        await flush()

        expect(imageResolver.mock.lastCall?.[0]).toEqual([
          { $asset: true, id: 'img-2' },
        ])
        expect(linkResolver).toHaveBeenCalledOnce()

        store.refreshResolver('placed', 'asset:unplaced')
        await flush()
        expect(imageResolver).toHaveBeenCalledTimes(2)
      })
    })
  })

  describe('stale detection', () => {
    it('marks data as stale when input changes after fetch', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `price-for-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'V1' },
      })

      store.fetchAll([nodeId])
      await flush()

      expect(store.isFieldStale(nodeId, 'details')).toBe(false)

      doc.updateNode(nodeId, { details: { sku: 'V2' } })

      expect(store.isFieldStale(nodeId, 'details')).toBe(true)
      expect(store.getFieldData(nodeId, 'details')?.data).toBe('price-for-V1')
    })

    it('clears stale flag after refreshNode', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `price-for-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'V1' },
      })

      store.fetchAll([nodeId])
      await flush()

      doc.updateNode(nodeId, { details: { sku: 'V2' } })
      expect(store.isFieldStale(nodeId, 'details')).toBe(true)

      store.refreshNode(nodeId)
      await flush()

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
      await flush()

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
      await flush()
      expect(resolver).toHaveBeenCalledOnce()

      doc.updateNode(nodeId, { details: { sku: 'V2' } })
      await flush()

      expect(resolver).toHaveBeenCalledOnce()
    })

    it('detects stale data for array external fields', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `data-for-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'catalog', {
        title: 'Catalog',
        items: [{ product: { sku: 'A' } }, { product: { sku: 'B' } }],
      })

      store.fetchAll([nodeId])
      await flush()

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
        inputs.map((i) => `data-for-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'catalog', {
        title: 'Catalog',
        items: [{ product: { sku: 'A' } }, { product: { sku: 'B' } }],
      })

      store.fetchAll([nodeId])
      await flush()

      doc.updateNode(nodeId, {
        items: [{ product: { sku: 'A-v2' } }, { product: { sku: 'B' } }],
      })

      store.refreshField(nodeId, 'items.0.product')
      await flush()

      expect(store.getFieldData(nodeId, 'items.0.product')?.data).toBe(
        'data-for-A-v2',
      )
      expect(store.isFieldStale(nodeId, 'items.0.product')).toBe(false)
    })

    it('marks unfetched field as stale when switching union to external branch', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `price-for-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'union', {
        content: { kind: 'static', text: 'hello' },
      })

      store.fetchAll([nodeId])
      store.observe({ debounceMs: 0 })
      await flush()

      expect(resolver).not.toHaveBeenCalled()
      expect(store.getStaleFields(nodeId)).toEqual([])

      doc.updateNode(nodeId, {
        content: { kind: 'product', product: { sku: 'X1' } },
      })

      expect(store.getStaleFields(nodeId)).toContain('content.product')
    })
  })

  describe('getStaleFields', () => {
    it('returns empty for nodes without external fields', async () => {
      const { doc, store } = setup({})

      const nodeId = doc.addNode('root', 'text', { content: 'hello' })
      expect(store.getStaleFields(nodeId)).toEqual([])
    })

    it('returns stale field paths when input changes after fetch', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `price-for-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'V1' },
      })

      store.fetchAll([nodeId])
      store.observe({ debounceMs: 0 })
      await flush()

      expect(store.getStaleFields(nodeId)).toEqual([])

      doc.updateNode(nodeId, { details: { sku: 'V2' } })
      await flush()

      expect(store.getStaleFields(nodeId)).toEqual(['details'])
      expect(Object.isFrozen(store.getStaleFields(nodeId))).toBe(true)
    })

    it('clears after refreshNode resolves', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `price-for-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'V1' },
      })

      store.fetchAll([nodeId])
      store.observe({ debounceMs: 0 })
      await flush()

      doc.updateNode(nodeId, { details: { sku: 'V2' } })
      await flush()

      expect(store.getStaleFields(nodeId)).toEqual(['details'])

      store.refreshNode(nodeId)
      await flush()

      expect(store.getStaleFields(nodeId)).toEqual([])
    })

    it('works with array wildcard paths', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `data-for-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'catalog', {
        title: 'Catalog',
        items: [{ product: { sku: 'A' } }, { product: { sku: 'B' } }],
      })

      store.fetchAll([nodeId])
      store.observe({ debounceMs: 0 })
      await flush()

      expect(store.getStaleFields(nodeId)).toEqual([])

      doc.updateNode(nodeId, {
        items: [{ product: { sku: 'A-changed' } }, { product: { sku: 'B' } }],
      })
      await flush()

      expect(store.getStaleFields(nodeId)).toEqual(['items.0.product'])
    })

    it('notifies subscribers when stale state changes', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'result'),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'V1' },
      })

      store.fetchAll([nodeId])
      await flush()

      const listener = vi.fn()
      store.subscribe(nodeId, listener)
      listener.mockClear()

      store.observe({ debounceMs: 0 })
      doc.updateNode(nodeId, { details: { sku: 'V2' } })
      await flush()

      expect(listener).toHaveBeenCalled()
      expect(store.getStaleFields(nodeId)).toEqual(['details'])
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
      const store = createExternalDataStore({ doc, resolve })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'V1' },
      })

      store.fetchAll([nodeId])
      await flush()

      doc.updateNode(nodeId, { details: { sku: 'V2' } })
      store.refreshNode(nodeId)
      await flush()

      vi.advanceTimersByTime(500)
      await flush()

      const entry = store.getFieldData(nodeId, 'details')
      expect(entry?.data).toBe('fresh-result')
    })

    it('resolves first batch when a second batch for the same resolver starts while loading', async () => {
      let callCount = 0
      const resolve: ResolveAction = async (requests) =>
        Promise.all(
          requests.map(async ({ inputs }) => {
            callCount++
            if (callCount === 1) {
              await new Promise((r) => setTimeout(r, 500))
            }
            return {
              data: inputs.map((i) => `result-${(i as { sku: string }).sku}`),
            }
          }),
        )

      const ydoc = new Y.Doc()
      const doc = createPageDocument({ ydoc, registry: testRegistry })
      const store = createExternalDataStore({ doc, resolve })

      const catalogId = doc.addNode('root', 'catalog', {
        title: 'Catalog',
        items: [
          { product: { sku: 'A' } },
          { product: { sku: 'B' } },
          { product: { sku: 'C' } },
        ],
      })

      store.fetchAll([catalogId])
      await flush()

      const productId = doc.addNode('root', 'product', {
        name: 'Extra',
        details: { sku: 'D' },
      })
      store.fetchAll([productId])

      await vi.advanceTimersByTimeAsync(500)
      await flush()

      expect(store.getFieldData(catalogId, 'items.0.product')?.status).toBe(
        'resolved',
      )
      expect(store.getFieldData(catalogId, 'items.0.product')?.data).toBe(
        'result-A',
      )
      expect(store.getFieldData(catalogId, 'items.1.product')?.data).toBe(
        'result-B',
      )
      expect(store.getFieldData(catalogId, 'items.2.product')?.data).toBe(
        'result-C',
      )
      expect(store.getFieldData(productId, 'details')?.status).toBe('resolved')
      expect(store.getFieldData(productId, 'details')?.data).toBe('result-D')
    })
  })

  describe('inline resolver registry', () => {
    it('works with per-item resolver adapter in inline registry', async () => {
      const input = defineResolverInput<{ price: number }>()({
        name: 'products',
        input: field.object({ sku: field.string() }),
      })
      const resolver = defineResolver(input, {
        resolve: async ({ sku }) => ({ price: sku.length * 10 }),
      })

      const registry: Record<string, ExternalResolver> = {
        [resolver.name]: resolver.adapter,
      }
      const { doc, store } = setup(registry)

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'ABC' },
      })

      store.fetchAll([nodeId])
      await flush()

      const entry = store.getFieldData(nodeId, 'details')
      expect(entry?.status).toBe('resolved')
      expect(entry?.data).toEqual({ price: 30 })
    })

    it('works with batch (load) resolver adapter in inline registry', async () => {
      const input = defineResolverInput<{ price: number }>()({
        name: 'products',
        input: field.object({ sku: field.string() }),
      })
      const resolver = defineResolver(input, {
        load: async (inputs) =>
          inputs.map((i) => ({ price: i.sku.length * 10 })),
      })

      const registry: Record<string, ExternalResolver> = {
        [resolver.name]: resolver.adapter,
      }
      const { doc, store } = setup(registry)

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'ABCD' },
      })

      store.fetchAll([nodeId])
      await flush()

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
        input: field.object({ sku: field.string() }),
      })
      const resolver = defineResolver(input, { load: loadFn })

      const registry: Record<string, ExternalResolver> = {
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
      await flush()

      expect(loadFn).toHaveBeenCalledOnce()
      expect(loadFn.mock.calls[0]![0]).toEqual([{ sku: 'ABC' }, { sku: 'XY' }])

      expect(store.getFieldData(id1, 'details')?.data).toEqual({ price: 3 })
      expect(store.getFieldData(id2, 'details')?.data).toEqual({ price: 2 })
    })

    it('combines multiple resolver definitions into one registry', () => {
      const pInput = defineResolverInput<{ price: number }>()({
        name: 'products',
        input: field.object({ sku: field.string() }),
      })
      const pResolver = defineResolver(pInput, {
        resolve: async ({ sku }) => ({ price: sku.length }),
      })

      const iInput = defineResolverInput<{ url: string }>()({
        name: 'images',
        input: field.object({ id: field.string() }),
      })
      const iResolver = defineResolver(iInput, {
        resolve: async ({ id }) => ({ url: `https://img/${id}` }),
      })

      const registry: Record<string, ExternalResolver> = {
        [pResolver.name]: pResolver.adapter,
        [iResolver.name]: iResolver.adapter,
      }

      expect(registry).toHaveProperty('products')
      expect(registry).toHaveProperty('images')
    })
  })

  describe('multi-level external fields', () => {
    const imageMetaResolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map((i) => ({
        alt: `Alt for ${(i as { url: string }).url}`,
        width: 800,
        height: 600,
      })),
    )

    const clockResolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map((i) => ({
        time: '14:30',
        timezone: (i as { timezone: string }).timezone,
        offset: 2,
      })),
    )

    function setupMultiLevel() {
      return setup({
        imageMeta: imageMetaResolver,
        clock: clockResolver,
      })
    }

    it('fetches all three levels in a single fetchAll', async () => {
      const { doc, store } = setupMultiLevel()

      const nodeId = doc.addNode('root', 'multiLevel', {
        title: 'Gallery Page',
        cover: { url: 'hero.jpg' },
        meta: { clock: { timezone: 'Europe/Berlin' } },
        gallery: [
          { image: { url: 'photo1.jpg' } },
          { image: { url: 'photo2.jpg' } },
        ],
      })

      store.fetchAll([nodeId])
      await flush()

      expect(imageMetaResolver).toHaveBeenCalledOnce()
      expect(imageMetaResolver.mock.calls[0]![0]).toEqual([
        { url: 'hero.jpg' },
        { url: 'photo1.jpg' },
        { url: 'photo2.jpg' },
      ])

      expect(clockResolver).toHaveBeenCalledOnce()
      expect(clockResolver.mock.calls[0]![0]).toEqual([
        { timezone: 'Europe/Berlin' },
      ])

      expect(store.getFieldData(nodeId, 'cover')?.status).toBe('resolved')
      expect(store.getFieldData(nodeId, 'cover')?.data).toEqual({
        alt: 'Alt for hero.jpg',
        width: 800,
        height: 600,
      })

      expect(store.getFieldData(nodeId, 'meta.clock')?.status).toBe('resolved')
      expect(store.getFieldData(nodeId, 'meta.clock')?.data).toEqual({
        time: '14:30',
        timezone: 'Europe/Berlin',
        offset: 2,
      })

      expect(store.getFieldData(nodeId, 'gallery.0.image')?.status).toBe(
        'resolved',
      )
      expect(store.getFieldData(nodeId, 'gallery.0.image')?.data).toEqual({
        alt: 'Alt for photo1.jpg',
        width: 800,
        height: 600,
      })

      expect(store.getFieldData(nodeId, 'gallery.1.image')?.status).toBe(
        'resolved',
      )
      expect(store.getFieldData(nodeId, 'gallery.1.image')?.data).toEqual({
        alt: 'Alt for photo2.jpg',
        width: 800,
        height: 600,
      })
    })

    it('detects stale on each level independently', async () => {
      const { doc, store } = setupMultiLevel()

      const nodeId = doc.addNode('root', 'multiLevel', {
        title: 'Test',
        cover: { url: 'old.jpg' },
        meta: { clock: { timezone: 'UTC' } },
        gallery: [{ image: { url: 'a.jpg' } }],
      })

      store.fetchAll([nodeId])
      await flush()

      doc.updateNode(nodeId, {
        cover: { url: 'new.jpg' },
        meta: { clock: { timezone: 'UTC' } },
        gallery: [{ image: { url: 'a.jpg' } }],
      })

      expect(store.isFieldStale(nodeId, 'cover')).toBe(true)
      expect(store.isFieldStale(nodeId, 'meta.clock')).toBe(false)
      expect(store.isFieldStale(nodeId, 'gallery.0.image')).toBe(false)
    })

    it('refreshField targets a single level without re-fetching others', async () => {
      const { doc, store } = setupMultiLevel()

      const nodeId = doc.addNode('root', 'multiLevel', {
        title: 'Test',
        cover: { url: 'hero.jpg' },
        meta: { clock: { timezone: 'UTC' } },
        gallery: [{ image: { url: 'a.jpg' } }],
      })

      store.fetchAll([nodeId])
      await flush()

      expect(imageMetaResolver).toHaveBeenCalledOnce()
      expect(clockResolver).toHaveBeenCalledOnce()

      store.refreshField(nodeId, 'meta.clock')
      await flush()

      expect(clockResolver).toHaveBeenCalledTimes(2)
      expect(imageMetaResolver).toHaveBeenCalledOnce()
    })

    it('refetch types are correct for all three levels', () => {
      type Props = PropsOf<typeof multiLevelSchema>

      assertType<
        Props['refetch'] extends (
          fieldPath: 'cover',
          input: { url: string },
        ) => Promise<ImageMetaData>
          ? true
          : false
      >(true)

      assertType<
        Props['refetch'] extends (
          fieldPath: 'meta.clock',
          input: { timezone: string },
        ) => Promise<ClockData>
          ? true
          : false
      >(true)

      assertType<
        Props['refetch'] extends (
          fieldPath: `gallery.${number}.image`,
          input: { url: string },
        ) => Promise<ImageMetaData>
          ? true
          : false
      >(true)
    })
  })

  describe('observe', () => {
    it('keeps observing until every observer released', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => ({ price: 1 })),
      )
      const { doc, store } = setup({ products: resolver })

      const release = store.observe({ debounceMs: 0 })
      const releaseOther = store.observe({ debounceMs: 0 })
      release()
      release()

      doc.addNode('root', 'product', { name: 'A', details: { sku: 'A' } })
      await flush()
      expect(resolver).toHaveBeenCalledOnce()

      releaseOther()
      doc.addNode('root', 'product', { name: 'B', details: { sku: 'B' } })
      await flush()
      expect(resolver).toHaveBeenCalledOnce()
    })

    it('restores the debounce when a faster observer leaves', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => ({ price: 1 })),
      )
      const { doc, store } = setup({ products: resolver })

      store.observe()
      store.observe({ debounceMs: 0 })()
      doc.addNode('root', 'product', { name: 'A', details: { sku: 'A' } })
      await flush()

      expect(resolver).not.toHaveBeenCalled()
    })

    it('applies the debounce of the latest observer', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => ({ price: 1 })),
      )
      const { doc, store } = setup({ products: resolver })

      store.observe()
      store.observe({ debounceMs: 0 })
      doc.addNode('root', 'product', { name: 'A', details: { sku: 'A' } })
      await flush()

      expect(resolver).toHaveBeenCalledOnce()
    })

    it('auto-fetches new nodes', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => ({ price: 99 })),
      )

      const { doc, store } = setup({ products: resolver })

      store.observe({ debounceMs: 0 })

      doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'NEW-1' },
      })

      await flush()

      expect(resolver).toHaveBeenCalledOnce()
      expect(resolver.mock.calls[0]![0]).toEqual([{ sku: 'NEW-1' }])
    })

    it('batches rapid additions', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `resolved-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      store.observe({ debounceMs: 0 })

      doc.addNode('root', 'product', {
        name: 'A',
        details: { sku: 'SKU-1' },
      })
      doc.addNode('root', 'product', {
        name: 'B',
        details: { sku: 'SKU-2' },
      })
      doc.addNode('root', 'product', {
        name: 'C',
        details: { sku: 'SKU-3' },
      })

      await flush()

      expect(resolver).toHaveBeenCalledOnce()
      expect(resolver.mock.calls[0]![0]).toHaveLength(3)
    })

    it('initial mode skips nodes that already have data', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'result'),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'EXISTING' },
      })

      store.fetchAll([nodeId])
      await flush()
      expect(resolver).toHaveBeenCalledOnce()

      store.observe({ debounceMs: 0 })
      await flush()

      expect(resolver).toHaveBeenCalledOnce()
    })

    it('initial mode does not re-fetch on input change', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'result'),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'V1' },
      })

      store.fetchAll([nodeId])
      await flush()
      expect(resolver).toHaveBeenCalledOnce()

      store.observe({ debounceMs: 0 })
      await flush()

      doc.updateNode(nodeId, { details: { sku: 'V2' } })
      await flush()

      expect(resolver).toHaveBeenCalledOnce()
    })

    it('always mode re-fetches on input change', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `resolved-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'alwaysRefetch', {
        name: 'Widget',
        details: { sku: 'V1' },
      })

      store.fetchAll([nodeId])
      store.observe({ debounceMs: 0 })
      await flush()
      expect(resolver).toHaveBeenCalledOnce()

      doc.updateNode(nodeId, { details: { sku: 'V2' } })
      await flush()

      expect(resolver).toHaveBeenCalledTimes(2)
      expect(store.getFieldData(nodeId, 'details')?.data).toBe('resolved-V2')
    })

    it('always mode skips when input unchanged', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'result'),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'alwaysRefetch', {
        name: 'Widget',
        details: { sku: 'SAME' },
      })

      store.fetchAll([nodeId])
      store.observe({ debounceMs: 0 })
      await flush()
      expect(resolver).toHaveBeenCalledOnce()

      doc.updateNode(nodeId, { name: 'Updated Name' })
      await flush()
      expect(resolver).toHaveBeenCalledOnce()
    })

    it('always mode auto-fetches when union switches to external branch', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `price-for-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'unionAlways', {
        content: { kind: 'static', text: 'hello' },
      })

      store.fetchAll([nodeId])
      store.observe({ debounceMs: 0 })
      await flush()

      expect(resolver).not.toHaveBeenCalled()

      doc.updateNode(nodeId, {
        content: { kind: 'product', product: { sku: 'X1' } },
      })
      await flush()

      expect(resolver).toHaveBeenCalledOnce()
      expect(resolver.mock.calls[0]![0]).toEqual([{ sku: 'X1' }])
    })

    it('initial mode auto-fetches unfetched field when union switches to external branch', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `price-for-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'union', {
        content: { kind: 'static', text: 'hello' },
      })

      store.fetchAll([nodeId])
      store.observe({ debounceMs: 0 })
      await flush()

      expect(resolver).not.toHaveBeenCalled()

      doc.updateNode(nodeId, {
        content: { kind: 'product', product: { sku: 'Y1' } },
      })
      await flush()

      expect(resolver).toHaveBeenCalledOnce()
      expect(store.getFieldData(nodeId, 'content.product')?.data).toBe(
        'price-for-Y1',
      )
    })

    it('handles slot children', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => ({ price: 42 })),
      )

      const { doc, store } = setup({ products: resolver })

      const containerId = doc.addNode('root', 'container', {
        title: 'Container',
      })

      store.observe({ debounceMs: 0 })
      await flush()

      expect(resolver).not.toHaveBeenCalled()

      doc.addNode(`${containerId}:children`, 'product', {
        name: 'Nested',
        details: { sku: 'SLOT-1' },
      })

      await flush()

      expect(resolver).toHaveBeenCalledOnce()
      expect(resolver.mock.calls[0]![0]).toEqual([{ sku: 'SLOT-1' }])
    })

    it('auto-fetches external fields from defaultSlot children', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => ({ price: 99, sku: (i as { sku: string }).sku })),
      )

      const { doc, store } = setup({ products: resolver })

      store.observe({ debounceMs: 0 })

      doc.addNode('root', 'containerWithDefaults')

      await flush()

      expect(resolver).toHaveBeenCalledOnce()
      expect(resolver.mock.calls[0]![0]).toEqual([{ sku: 'DEFAULT-SKU' }])
    })

    it('does not double-fetch when observe and fetchAll overlap for new node', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `resolved-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      store.observe({ debounceMs: 0 })

      const nodeId = doc.addNode('root', 'catalog', {
        title: 'Catalog',
        items: [{ product: { sku: 'A' } }, { product: { sku: 'B' } }],
      })

      await flush()

      expect(resolver).toHaveBeenCalledOnce()

      const allRootChildren = doc.getChildren('root')
      store.fetchAll(allRootChildren)
      await flush()

      expect(resolver).toHaveBeenCalledOnce()
      expect(store.getFieldData(nodeId, 'items.0.product')?.data).toBe(
        'resolved-A',
      )
      expect(store.getFieldData(nodeId, 'items.1.product')?.data).toBe(
        'resolved-B',
      )
    })

    it('does not double-fetch when fetchAll races with observe loading state', async () => {
      const resolver = vi.fn<ExternalResolver>(
        async (inputs) =>
          new Promise((resolve) =>
            setTimeout(
              () =>
                resolve(
                  inputs.map((i) => `resolved-${(i as { sku: string }).sku}`),
                ),
              100,
            ),
          ),
      )

      const ydoc = new Y.Doc()
      const doc = createPageDocument({ ydoc, registry: testRegistry })
      const store = createExternalDataStore({
        doc,
        resolve: resolveActionFrom({ products: resolver }),
      })

      store.observe({ debounceMs: 0 })

      doc.addNode('root', 'catalog', {
        title: 'Catalog',
        items: [{ product: { sku: 'X' } }],
      })

      await flush()
      expect(resolver).toHaveBeenCalledOnce()

      store.fetchAll(doc.getChildren('root'))

      await vi.advanceTimersByTimeAsync(100)
      await flush()

      expect(resolver).toHaveBeenCalledOnce()
    })

    it('does not double-fetch when fetchAll is called twice synchronously', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `resolved-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'catalog', {
        title: 'Catalog',
        items: [{ product: { sku: 'A' } }, { product: { sku: 'B' } }],
      })

      const allNodes = doc.getChildren('root')
      store.fetchAll(allNodes)
      store.fetchAll(allNodes)
      await flush()

      expect(resolver).toHaveBeenCalledOnce()
      expect(store.getFieldData(nodeId, 'items.0.product')?.data).toBe(
        'resolved-A',
      )
      expect(store.getFieldData(nodeId, 'items.1.product')?.data).toBe(
        'resolved-B',
      )
    })

    it('debounces slow additions with debounceMs', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `resolved-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({ products: resolver })

      store.observe({ debounceMs: 200 })

      doc.addNode('root', 'product', {
        name: 'A',
        details: { sku: 'SKU-1' },
      })

      vi.advanceTimersByTime(100)
      expect(resolver).not.toHaveBeenCalled()

      doc.addNode('root', 'product', {
        name: 'B',
        details: { sku: 'SKU-2' },
      })

      vi.advanceTimersByTime(100)
      expect(resolver).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(200)

      expect(resolver).toHaveBeenCalledOnce()
      expect(resolver.mock.calls[0]![0]).toHaveLength(2)
    })

    it('cleanup stops observation', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'result'),
      )

      const { doc, store } = setup({ products: resolver })

      const cleanup = store.observe({ debounceMs: 0 })
      cleanup()

      doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'AFTER-CLEANUP' },
      })

      await flush()

      expect(resolver).not.toHaveBeenCalled()
    })

    it('dispose stops observation', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'result'),
      )

      const { doc, store } = setup({ products: resolver })

      store.observe({ debounceMs: 0 })
      store.dispose()

      doc.addNode('root', 'product', {
        name: 'Widget',
        details: { sku: 'AFTER-DISPOSE' },
      })

      await flush()

      expect(resolver).not.toHaveBeenCalled()
    })
  })

  describe('union arrays', () => {
    it('resolves external fields in different union branches within an array', async () => {
      const imageResolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => ({
          alt: `alt-${(i as { id: string }).id}`,
          width: 800,
          height: 600,
        })),
      )
      const productResolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => ({
          name: `Product ${(i as { sku: string }).sku}`,
          price: 42,
        })),
      )

      const { doc, store } = setup({
        images: imageResolver,
        products: productResolver,
      })

      const nodeId = doc.addNode('root', 'unionArray', {
        heading: 'Mixed Content',
        blocks: [
          { text: 'Hello world' },
          { image: { id: 'img-1' } },
          { product: { sku: 'SKU-A' } },
          { text: 'Another text' },
          { image: { id: 'img-2' } },
          { product: { sku: 'SKU-B' } },
        ],
      })

      store.fetchAll([nodeId])
      await flush()

      expect(imageResolver).toHaveBeenCalledOnce()
      expect(imageResolver.mock.calls[0]![0]).toEqual([
        { id: 'img-1' },
        { id: 'img-2' },
      ])

      expect(productResolver).toHaveBeenCalledOnce()
      expect(productResolver.mock.calls[0]![0]).toEqual([
        { sku: 'SKU-A' },
        { sku: 'SKU-B' },
      ])

      expect(store.getFieldData(nodeId, 'blocks.1.image')?.status).toBe(
        'resolved',
      )
      expect(store.getFieldData(nodeId, 'blocks.1.image')?.data).toEqual({
        alt: 'alt-img-1',
        width: 800,
        height: 600,
      })

      expect(store.getFieldData(nodeId, 'blocks.4.image')?.status).toBe(
        'resolved',
      )
      expect(store.getFieldData(nodeId, 'blocks.4.image')?.data).toEqual({
        alt: 'alt-img-2',
        width: 800,
        height: 600,
      })

      expect(store.getFieldData(nodeId, 'blocks.2.product')?.status).toBe(
        'resolved',
      )
      expect(store.getFieldData(nodeId, 'blocks.2.product')?.data).toEqual({
        name: 'Product SKU-A',
        price: 42,
      })

      expect(store.getFieldData(nodeId, 'blocks.5.product')?.status).toBe(
        'resolved',
      )
      expect(store.getFieldData(nodeId, 'blocks.5.product')?.data).toEqual({
        name: 'Product SKU-B',
        price: 42,
      })

      expect(store.getFieldData(nodeId, 'blocks.0.image')).toBeUndefined()
      expect(store.getFieldData(nodeId, 'blocks.0.product')).toBeUndefined()
      expect(store.getFieldData(nodeId, 'blocks.3.image')).toBeUndefined()
      expect(store.getFieldData(nodeId, 'blocks.3.product')).toBeUndefined()
    })

    it('resolves each discriminated item with its own branch resolver', async () => {
      const imageResolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `image-${(i as { id: string }).id}`),
      )
      const productResolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => `product-${(i as { sku: string }).sku}`),
      )

      const { doc, store } = setup({
        images: imageResolver,
        products: productResolver,
      })

      const nodeId = doc.addNode('root', 'discriminatedArray', {
        blocks: [
          { kind: 'image', media: { id: 'a' } },
          { kind: 'product', media: { sku: 'b' } },
        ],
      })

      store.fetchAll([nodeId])
      await flush()

      expect(imageResolver).toHaveBeenCalledOnce()
      expect(imageResolver.mock.calls[0]![0]).toEqual([{ id: 'a' }])
      expect(productResolver).toHaveBeenCalledOnce()
      expect(productResolver.mock.calls[0]![0]).toEqual([{ sku: 'b' }])
      expect(store.getFieldData(nodeId, 'blocks.0.media')?.data).toBe('image-a')
      expect(store.getFieldData(nodeId, 'blocks.1.media')?.data).toBe(
        'product-b',
      )
    })

    it('refetches a shared path with the new branch resolver', async () => {
      const images = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'image'),
      )
      const videos = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'video'),
      )
      const { doc, store } = setup({ images, videos })

      const nodeId = doc.addNode('root', 'mediaSwitch', {
        content: { kind: 'image', media: { id: 'x' } },
      })
      store.fetchAll([nodeId])
      store.observe({ debounceMs: 0 })
      await flush()
      expect(store.getFieldData(nodeId, 'content.media')?.data).toBe('image')

      doc.updateNode(nodeId, { content: { kind: 'video', media: { id: 'x' } } })
      expect(store.getFieldData(nodeId, 'content.media')).toBeUndefined()
      await flush()

      expect(videos).toHaveBeenCalledOnce()
      expect(store.getFieldData(nodeId, 'content.media')?.data).toBe('video')
    })

    it('keeps the result when another option resolves the field the same way', async () => {
      const images = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'image'),
      )
      const { doc, store } = setup({ images })

      const nodeId = doc.addNode('root', 'mediaPair', {
        content: { kind: 'a', media: { id: 'x' } },
      })
      store.fetchAll([nodeId])
      store.observe({ debounceMs: 0 })
      await flush()
      doc.updateNode(nodeId, { content: { kind: 'b', media: { id: 'x' } } })
      await flush()

      expect(images).toHaveBeenCalledOnce()
      expect(store.getFieldData(nodeId, 'content.media')?.data).toBe('image')
    })

    it('scopes options with several discriminator values', async () => {
      const images = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'image'),
      )
      const videos = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'video'),
      )
      const { doc, store } = setup({ images, videos })

      const nodeId = doc.addNode('root', 'mediaKinds', {
        content: { kind: 'video', media: { id: 'x' } },
      })
      store.fetchAll([nodeId])
      await flush()

      expect(images).not.toHaveBeenCalled()
      expect(store.getFieldData(nodeId, 'content.media')?.data).toBe('video')
    })

    it('keeps another branch result out of a refresh', async () => {
      const images = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'image'),
      )
      const videos = vi.fn<ExternalResolver>(() => new Promise(() => {}))
      const { doc, store } = setup({ images, videos })

      const nodeId = doc.addNode('root', 'mediaSwitch', {
        content: { kind: 'image', media: { id: 'x' } },
      })
      store.fetchAll([nodeId])
      await flush()
      doc.updateNode(nodeId, { content: { kind: 'video', media: { id: 'x' } } })
      void store.refreshField(nodeId, 'content.media')
      await flush()

      expect(store.getFieldData(nodeId, 'content.media')?.data).toBeUndefined()
    })

    it('refetches the only field declared at a path outside the node branch', async () => {
      const images = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'image'),
      )
      const { doc, store } = setup({ images })

      const nodeId = doc.addNode('root', 'unionArray', {
        heading: 'Text only',
        blocks: [{ text: 'a' }],
      })

      await expect(
        store.resolveField(nodeId, 'blocks.0.image', { id: 'x' }),
      ).resolves.toBe('image')
    })

    it('drops an old branch response that lands after the switch', async () => {
      let resolveImages: (value: unknown[]) => void = () => {}
      const images = vi.fn<ExternalResolver>(
        () =>
          new Promise((resolve) => {
            resolveImages = resolve
          }),
      )
      const videos = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'video'),
      )
      const { doc, store } = setup({ images, videos })

      const nodeId = doc.addNode('root', 'mediaSwitch', {
        content: { kind: 'image', media: { id: 'x' } },
      })
      store.fetchAll([nodeId])
      store.observe({ debounceMs: 100 })
      doc.updateNode(nodeId, { content: { kind: 'video', media: { id: 'x' } } })
      resolveImages(['image'])
      await flush()

      expect(store.getFieldData(nodeId, 'content.media')).toBeUndefined()
      await vi.advanceTimersByTimeAsync(100)
      expect(store.getFieldData(nodeId, 'content.media')?.data).toBe('video')
    })

    it('does not create phantom entries for union branches without the field', async () => {
      const imageResolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => ({ alt: `alt-${(i as { id: string }).id}` })),
      )
      const productResolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => ({ name: `Product ${(i as { sku: string }).sku}` })),
      )

      const { doc, store } = setup({
        images: imageResolver,
        products: productResolver,
      })

      const nodeId = doc.addNode('root', 'unionArray', {
        heading: 'Only Text',
        blocks: [{ text: 'A' }, { text: 'B' }],
      })

      store.fetchAll([nodeId])
      await flush()

      expect(imageResolver).not.toHaveBeenCalled()
      expect(productResolver).not.toHaveBeenCalled()
      expect(store.getNodeExternalData(nodeId)).toBeUndefined()
    })

    it('maps responses correctly after removing array items', async () => {
      const productResolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => ({ name: `Product ${(i as { sku: string }).sku}` })),
      )
      const imageResolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) => ({ alt: `alt-${(i as { id: string }).id}` })),
      )

      const { doc, store } = setup({
        products: productResolver,
        images: imageResolver,
      })

      const nodeId = doc.addNode('root', 'unionArray', {
        heading: 'Mixed',
        blocks: [
          { image: { id: 'img-1' } },
          { product: { sku: 'SKU-A' } },
          { product: { sku: 'SKU-B' } },
        ],
      })

      store.fetchAll([nodeId])
      await flush()

      expect(store.getFieldData(nodeId, 'blocks.1.product')?.data).toEqual({
        name: 'Product SKU-A',
      })
      expect(store.getFieldData(nodeId, 'blocks.2.product')?.data).toEqual({
        name: 'Product SKU-B',
      })

      doc.updateNode(nodeId, {
        heading: 'Mixed',
        blocks: [{ product: { sku: 'SKU-A' } }, { product: { sku: 'SKU-B' } }],
      })

      productResolver.mockClear()
      imageResolver.mockClear()

      store.fetchAll([nodeId])
      await flush()

      expect(store.getFieldData(nodeId, 'blocks.0.product')?.status).toBe(
        'resolved',
      )
      expect(store.getFieldData(nodeId, 'blocks.0.product')?.data).toEqual({
        name: 'Product SKU-A',
      })
      expect(store.getFieldData(nodeId, 'blocks.1.product')?.status).toBe(
        'resolved',
      )
      expect(store.getFieldData(nodeId, 'blocks.1.product')?.data).toEqual({
        name: 'Product SKU-B',
      })

      expect(imageResolver).not.toHaveBeenCalled()
    })
  })

  describe('descriptor select', () => {
    it('applies select to resolved data', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'ok'),
      )
      const { doc, store } = setup({ products: resolver })

      const nodeId = doc.addNode('root', 'selective', {
        details: { sku: 'GOOD' },
      })

      store.fetchAll([nodeId])
      await flush()

      const entry = store.getFieldData(nodeId, 'details')
      expect(entry?.status).toBe('resolved')
      expect(entry?.data).toBe('selected:ok')
    })

    it('keeps select per field when components share a resolver', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'ok'),
      )
      const { doc, store } = setup({ products: resolver })

      const plainId = doc.addNode('root', 'product', {
        name: 'Plain',
        details: { sku: 'A' },
      })
      const selectiveId = doc.addNode('root', 'selective', {
        details: { sku: 'B' },
      })

      store.fetchAll([plainId, selectiveId])
      await flush()

      expect(resolver).toHaveBeenCalledOnce()
      expect(store.getFieldData(plainId, 'details')?.data).toBe('ok')
      expect(store.getFieldData(selectiveId, 'details')?.data).toBe(
        'selected:ok',
      )
    })

    it('marks the item as error when select throws and keeps siblings resolved', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map((i) =>
          (i as { sku: string }).sku === 'BAD' ? 'bad' : 'ok',
        ),
      )
      const { doc, store } = setup({ products: resolver })

      const goodId = doc.addNode('root', 'selective', {
        details: { sku: 'GOOD' },
      })
      const badId = doc.addNode('root', 'selective', {
        details: { sku: 'BAD' },
      })

      store.fetchAll([goodId, badId])
      await flush()

      expect(store.getFieldData(goodId, 'details')?.status).toBe('resolved')
      expect(store.getFieldData(goodId, 'details')?.data).toBe('selected:ok')

      const failed = store.getFieldData(badId, 'details')
      expect(failed?.status).toBe('error')
      expect(failed?.data).toBeUndefined()
      expect(failed?.error).toBeInstanceOf(Error)
      expect((failed?.error as Error | undefined)?.message).toBe(
        'select failed',
      )
    })
  })

  describe('previews', () => {
    const skuPreview: ExternalPreview = (value) =>
      `p:${(value as { sku: string }).sku}`

    it('shows select-projected preview data while the resolver is in flight', async () => {
      let release = () => {}
      const resolver = vi.fn<ExternalResolver>(
        (inputs) =>
          new Promise((res) => {
            release = () => res(inputs.map(() => 'ok'))
          }),
      )
      const { doc, store } = setup(
        { products: resolver },
        { products: skuPreview },
      )

      const nodeId = doc.addNode('root', 'selective', {
        details: { sku: 'V1' },
      })

      store.fetchAll([nodeId])

      const loading = store.getFieldData(nodeId, 'details')
      expect(loading?.status).toBe('loading')
      expect(loading?.data).toBe('selected:p:V1')

      await vi.advanceTimersByTimeAsync(0)
      release()
      await flush()

      const resolved = store.getFieldData(nodeId, 'details')
      expect(resolved?.status).toBe('resolved')
      expect(resolved?.data).toBe('selected:ok')
    })

    it('replaces stale data with the new input’s preview on a swap', async () => {
      const releases: Array<() => void> = []
      const resolver = vi.fn<ExternalResolver>(
        (inputs) =>
          new Promise((res) => {
            releases.push(() =>
              res(inputs.map((i) => `for-${(i as { sku: string }).sku}`)),
            )
          }),
      )
      const { doc, store } = setup(
        { products: resolver },
        { products: skuPreview },
      )

      const nodeId = doc.addNode('root', 'selective', {
        details: { sku: 'V1' },
      })
      store.fetchAll([nodeId])
      await flush()
      releases[0]!()
      await flush()
      expect(store.getFieldData(nodeId, 'details')?.data).toBe(
        'selected:for-V1',
      )

      doc.updateNode(nodeId, { details: { sku: 'V2' } })
      store.refreshNode(nodeId)
      await vi.advanceTimersByTimeAsync(0)

      const swapped = store.getFieldData(nodeId, 'details')
      expect(swapped?.status).toBe('loading')
      expect(swapped?.data).toBe('selected:p:V2')

      releases[1]!()
      await flush()
      expect(store.getFieldData(nodeId, 'details')?.data).toBe(
        'selected:for-V2',
      )
    })

    it('keeps the loading entry data-less when the preview throws', async () => {
      const resolver = vi.fn<ExternalResolver>(async (inputs) =>
        inputs.map(() => 'ok'),
      )
      const { doc, store } = setup(
        { products: resolver },
        {
          products: () => {
            throw new Error('preview boom')
          },
        },
      )

      const nodeId = doc.addNode('root', 'selective', {
        details: { sku: 'V1' },
      })
      store.fetchAll([nodeId])

      const loading = store.getFieldData(nodeId, 'details')
      expect(loading?.status).toBe('loading')
      expect(loading?.data).toBeUndefined()

      await flush()
      expect(store.getFieldData(nodeId, 'details')?.data).toBe('selected:ok')
    })
  })

  describe('cleared inputs', () => {
    function clearable(products: ExternalResolver) {
      const { doc, store } = setup({ products })
      store.observe({ debounceMs: 0 })
      const nodeId = doc.addNode('root', 'clearable', {
        details: { sku: 'V1' },
      })
      return { doc, store, nodeId }
    }

    it('drops a failed entry once its input is cleared', async () => {
      const { doc, store, nodeId } = clearable(async () => {
        throw new Error('down')
      })
      await flush()
      expect(store.getFieldData(nodeId, 'details')?.status).toBe('error')

      doc.updateNode(nodeId, { details: null })

      expect(store.getNodeExternalData(nodeId)).toBeUndefined()
      expect(store.getStaleFields(nodeId)).toEqual([])
    })

    it('drops a response that lands after its input was cleared', async () => {
      const { promise, reject } = Promise.withResolvers<unknown[]>()
      const { doc, store, nodeId } = clearable(() => promise)
      await flush()
      expect(store.getFieldData(nodeId, 'details')?.status).toBe('loading')

      doc.updateNode(nodeId, { details: null })
      reject(new Error('down'))
      await flush()

      expect(store.getNodeExternalData(nodeId)).toBeUndefined()
    })

    it('loads again once the input is set again', async () => {
      const { doc, store, nodeId } = clearable(async (inputs) =>
        inputs.map((input) => `price-for-${(input as { sku: string }).sku}`),
      )
      await flush()
      doc.updateNode(nodeId, { details: null })
      doc.updateNode(nodeId, { details: { sku: 'V2' } })
      await flush()

      expect(store.getFieldData(nodeId, 'details')?.data).toBe('price-for-V2')
    })
  })

  describe("refetch 'always' error entries", () => {
    it('does not retry an unchanged input after an error, but retries when it changes', async () => {
      let down = true
      const resolver = vi.fn<ExternalResolver>(async (inputs) => {
        if (down) throw new Error('down')
        return inputs.map((i) => `price-${(i as { sku: string }).sku}`)
      })
      const { doc, store } = setup({ products: resolver })

      store.observe({ debounceMs: 0 })

      const nodeId = doc.addNode('root', 'alwaysRefetch', {
        name: 'Widget',
        details: { sku: 'V1' },
      })
      await flush()

      expect(resolver).toHaveBeenCalledOnce()
      expect(store.getFieldData(nodeId, 'details')?.status).toBe('error')

      doc.updateNode(nodeId, { name: 'Renamed', details: { sku: 'V1' } })
      await flush()

      expect(resolver).toHaveBeenCalledOnce()

      down = false
      doc.updateNode(nodeId, { name: 'Renamed', details: { sku: 'V2' } })
      await flush()

      expect(resolver).toHaveBeenCalledTimes(2)
      expect(store.getFieldData(nodeId, 'details')?.status).toBe('resolved')
      expect(store.getFieldData(nodeId, 'details')?.data).toBe('price-V2')
    })
  })
})
