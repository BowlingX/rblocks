import { describe, expect, it } from 'vitest'
import {
  collectExternalFields,
  defineComponent,
  defineResolver,
  field,
  mapWithConcurrency,
} from './cms'

const imagesResolver = defineResolver({
  name: 'images',
  input: { id: field.string({ label: 'Image ID' }) },
  resolve: async () => null,
})

const linksResolver = defineResolver({
  name: 'links',
  input: { href: field.string() },
  resolve: async () => null,
})

const socialLinksResolver = defineResolver({
  name: 'social-links',
  input: { platform: field.string() },
  resolve: async () => null,
})

const mediaResolver = defineResolver({
  name: 'media',
  input: { assetId: field.string() },
  resolve: async () => null,
})

const apiResolver = defineResolver({
  name: 'api',
  input: { endpoint: field.string() },
  resolve: async () => null,
})

const productsResolver = defineResolver({
  name: 'products',
  input: { sku: field.string(), region: field.string() },
  resolve: async () => null,
})

const simpleResolver = defineResolver({
  name: 'resolver',
  input: { key: field.string() },
  resolve: async () => null,
})

describe('collectExternalFields', () => {
  it('returns empty array for schema with no external fields', () => {
    const schema = defineComponent({
      type: 'text',
      props: field.object({
        title: field.string({ label: 'Title' }),
        count: field.number(),
      }),
    })

    expect(schema.externalFields).toEqual([])
  })

  it('finds a top-level external field', () => {
    const schema = defineComponent({
      type: 'hero',
      props: field.object({
        title: field.string(),
        image: field.external(imagesResolver),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0].path).toEqual(['image'])
    expect(schema.externalFields[0].resolver).toBe('images')
  })

  it('finds nested external fields inside objects', () => {
    const schema = defineComponent({
      type: 'card',
      props: field.object({
        title: field.string(),
        cta: field.object({
          label: field.string(),
          link: field.external(linksResolver),
        }),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0].path).toEqual(['cta', 'link'])
    expect(schema.externalFields[0].resolver).toBe('links')
  })

  it('finds multiple external fields at different depths', () => {
    const schema = defineComponent({
      type: 'page',
      props: field.object({
        hero: field.external(imagesResolver),
        footer: field.object({
          copyright: field.string(),
          social: field.external(socialLinksResolver),
        }),
      }),
    })

    expect(schema.externalFields).toHaveLength(2)
    expect(schema.externalFields[0].path).toEqual(['hero'])
    expect(schema.externalFields[0].resolver).toBe('images')
    expect(schema.externalFields[1].path).toEqual(['footer', 'social'])
    expect(schema.externalFields[1].resolver).toBe('social-links')
  })

  it('finds external fields inside arrays using wildcard path', () => {
    const schema = defineComponent({
      type: 'gallery',
      props: field.object({
        items: field.array(
          field.object({
            caption: field.string(),
            media: field.external(mediaResolver),
          }),
        ),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0].path).toEqual(['items', '*', 'media'])
    expect(schema.externalFields[0].resolver).toBe('media')
  })

  it('handles optional external fields (wrapped in ZodOptional)', () => {
    const schema = defineComponent({
      type: 'banner',
      props: field.object({
        background: field.external(imagesResolver).optional(),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0].path).toEqual(['background'])
    expect(schema.externalFields[0].resolver).toBe('images')
  })

  it('returns cached externalFields on the component schema', () => {
    const schema = defineComponent({
      type: 'test',
      props: field.object({
        data: field.external(apiResolver),
      }),
    })

    expect(schema.externalFields).toBe(schema.externalFields)
  })

  it('preserves input schema on the descriptor', () => {
    const schema = defineComponent({
      type: 'product',
      props: field.object({
        details: field.external(productsResolver),
      }),
    })

    const descriptor = schema.externalFields[0]
    const shape = (
      descriptor.inputSchema as unknown as { shape: Record<string, unknown> }
    ).shape
    expect(shape).toHaveProperty('sku')
    expect(shape).toHaveProperty('region')
  })

  it('works with collectExternalFields directly on a sub-schema', () => {
    const subSchema = field.object({
      nested: field.external(simpleResolver),
    })

    const results = collectExternalFields(subSchema)
    expect(results).toHaveLength(1)
    expect(results[0].path).toEqual(['nested'])
  })
})

describe('defineResolver', () => {
  it('creates a resolver definition with resolve function', () => {
    const resolver = defineResolver({
      name: 'test',
      input: { id: field.string() },
      resolve: async ({ id }) => ({ value: id }),
    })

    expect(resolver.name).toBe('test')
    expect(resolver.inputShape).toHaveProperty('id')
    expect(resolver.resolve).toBeTypeOf('function')
    expect(resolver.adapter).toBeTypeOf('function')
  })

  it('creates a resolver definition with load (batch) function', () => {
    const resolver = defineResolver({
      name: 'batch-test',
      input: { id: field.string() },
      load: async (inputs) => inputs.map((i) => ({ value: i.id })),
    })

    expect(resolver.name).toBe('batch-test')
    expect(resolver.load).toBeTypeOf('function')
    expect(resolver.adapter).toBeTypeOf('function')
  })

  it('adapter delegates to resolve for per-item resolvers', async () => {
    const resolver = defineResolver({
      name: 'per-item',
      input: { city: field.string() },
      resolve: async ({ city }) => ({ weather: `sunny in ${city}` }),
    })

    const ctx = { signal: AbortSignal.timeout(5000), services: {} }
    const results = await resolver.adapter(
      [{ city: 'berlin' }, { city: 'tokyo' }],
      ctx,
    )

    expect(results).toEqual([
      { weather: 'sunny in berlin' },
      { weather: 'sunny in tokyo' },
    ])
  })

  it('adapter delegates to load for batch resolvers', async () => {
    const resolver = defineResolver({
      name: 'batch',
      input: { sku: field.string() },
      load: async (inputs) =>
        inputs.map((i) => ({ price: `$${i.sku.length}` })),
    })

    const ctx = { signal: AbortSignal.timeout(5000), services: {} }
    const results = await resolver.adapter([{ sku: 'ABC' }, { sku: 'XY' }], ctx)

    expect(results).toEqual([{ price: '$3' }, { price: '$2' }])
  })

  it('passes context with signal to resolve function', async () => {
    const controller = new AbortController()
    let receivedSignal: AbortSignal | null = null

    const resolver = defineResolver({
      name: 'signal-test',
      input: { key: field.string() },
      resolve: async (_input, { signal }) => {
        receivedSignal = signal
        return null
      },
    })

    await resolver.adapter([{ key: 'test' }], {
      signal: controller.signal,
      services: {},
    })
    expect(receivedSignal).toBe(controller.signal)
  })

  it('passes context with signal to load function', async () => {
    const controller = new AbortController()
    let receivedSignal: AbortSignal | null = null

    const resolver = defineResolver({
      name: 'signal-test',
      input: { key: field.string() },
      load: async (_inputs, { signal }) => {
        receivedSignal = signal
        return [null]
      },
    })

    await resolver.adapter([{ key: 'test' }], {
      signal: controller.signal,
      services: {},
    })
    expect(receivedSignal).toBe(controller.signal)
  })
})

describe('field.external with ResolverDefinition', () => {
  it('accepts a resolver definition and extracts name + inputShape', () => {
    const resolver = defineResolver({
      name: 'products',
      input: { sku: field.string({ label: 'SKU' }) },
      resolve: async ({ sku }) => ({ price: sku.length }),
    })

    const schema = defineComponent({
      type: 'product',
      props: field.object({
        details: field.external(resolver),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0].path).toEqual(['details'])
    expect(schema.externalFields[0].resolver).toBe('products')
  })

  it('preserves input schema from resolver definition', () => {
    const resolver = defineResolver({
      name: 'api',
      input: {
        endpoint: field.string(),
        region: field.string(),
      },
      resolve: async () => null,
    })

    const schema = defineComponent({
      type: 'test',
      props: field.object({
        data: field.external(resolver),
      }),
    })

    const shape = (
      schema.externalFields[0].inputSchema as unknown as {
        shape: Record<string, unknown>
      }
    ).shape
    expect(shape).toHaveProperty('endpoint')
    expect(shape).toHaveProperty('region')
  })
})

describe('mapWithConcurrency', () => {
  it('resolves all items with unlimited concurrency', async () => {
    const items = [1, 2, 3, 4, 5]
    const results = await mapWithConcurrency(
      items,
      async (n) => n * 2,
      items.length,
    )
    expect(results).toEqual([2, 4, 6, 8, 10])
  })

  it('limits parallel execution to the specified concurrency', async () => {
    let active = 0
    let maxActive = 0

    const items = [10, 20, 30, 40, 50]
    await mapWithConcurrency(
      items,
      async (n) => {
        active++
        maxActive = Math.max(maxActive, active)
        await new Promise((r) => setTimeout(r, n))
        active--
        return n
      },
      2,
    )

    expect(maxActive).toBe(2)
  })

  it('preserves result order regardless of completion order', async () => {
    const delays = [30, 10, 20]
    const results = await mapWithConcurrency(
      delays,
      async (ms) => {
        await new Promise((r) => setTimeout(r, ms))
        return `done-${ms}`
      },
      2,
    )

    expect(results).toEqual(['done-30', 'done-10', 'done-20'])
  })

  it('handles concurrency of 1 (sequential)', async () => {
    const order: number[] = []
    const items = [1, 2, 3]

    await mapWithConcurrency(
      items,
      async (n) => {
        order.push(n)
        await new Promise((r) => setTimeout(r, 1))
        return n
      },
      1,
    )

    expect(order).toEqual([1, 2, 3])
  })

  it('handles empty input', async () => {
    const results = await mapWithConcurrency([], async (n: number) => n, 5)
    expect(results).toEqual([])
  })
})

describe('defineResolver concurrency', () => {
  it('stores default concurrency on the resolver definition', () => {
    const resolver = defineResolver({
      name: 'test',
      input: { id: field.string() },
      concurrency: 3,
      resolve: async ({ id }) => ({ value: id }),
    })

    expect(resolver.concurrency).toBe(3)
  })

  it('adapter respects default concurrency from resolver definition', async () => {
    let active = 0
    let maxActive = 0

    const resolver = defineResolver({
      name: 'test',
      input: { id: field.string() },
      concurrency: 2,
      resolve: async ({ id }) => {
        active++
        maxActive = Math.max(maxActive, active)
        await new Promise((r) => setTimeout(r, 10))
        active--
        return { value: id }
      },
    })

    const items = Array.from({ length: 6 }, (_, i) => ({ id: `item-${i}` }))
    await resolver.adapter(items, {
      signal: AbortSignal.timeout(5000),
      services: {},
    })

    expect(maxActive).toBe(2)
  })

  it('context.concurrency overrides resolver default', async () => {
    let active = 0
    let maxActive = 0

    const resolver = defineResolver({
      name: 'test',
      input: { id: field.string() },
      concurrency: 2,
      resolve: async ({ id }) => {
        active++
        maxActive = Math.max(maxActive, active)
        await new Promise((r) => setTimeout(r, 10))
        active--
        return { value: id }
      },
    })

    const items = Array.from({ length: 6 }, (_, i) => ({ id: `item-${i}` }))
    await resolver.adapter(items, {
      signal: AbortSignal.timeout(5000),
      concurrency: 1,
      services: {},
    })

    expect(maxActive).toBe(1)
  })

  it('batch (load) resolver ignores concurrency (single call)', async () => {
    let callCount = 0

    const resolver = defineResolver({
      name: 'test',
      input: { id: field.string() },
      concurrency: 2,
      load: async (inputs) => {
        callCount++
        return inputs.map((i) => ({ value: i.id }))
      },
    })

    const items = Array.from({ length: 6 }, (_, i) => ({ id: `item-${i}` }))
    const results = await resolver.adapter(items, {
      signal: AbortSignal.timeout(5000),
      services: {},
    })

    expect(callCount).toBe(1)
    expect(results).toHaveLength(6)
  })
})
