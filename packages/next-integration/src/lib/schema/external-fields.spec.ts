import { describe, expect, it } from 'vitest'
import {
  collectExternalFields,
  defineComponent,
  defineResolver,
  field,
} from './cms'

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
        image: field.external('images', {
          id: field.string({ label: 'Image ID' }),
        }),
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
          link: field.external('links', {
            href: field.string(),
          }),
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
        hero: field.external('images', {
          id: field.string(),
        }),
        footer: field.object({
          copyright: field.string(),
          social: field.external('social-links', {
            platform: field.string(),
          }),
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
            media: field.external('media', {
              assetId: field.string(),
            }),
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
        background: field
          .external('images', {
            id: field.string(),
          })
          .optional(),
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
        data: field.external('api', {
          endpoint: field.string(),
        }),
      }),
    })

    expect(schema.externalFields).toBe(schema.externalFields)
  })

  it('preserves input schema on the descriptor', () => {
    const schema = defineComponent({
      type: 'product',
      props: field.object({
        details: field.external('products', {
          sku: field.string(),
          region: field.string(),
        }),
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
      nested: field.external('resolver', {
        key: field.string(),
      }),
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

    const ctx = { signal: AbortSignal.timeout(5000) }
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

    const ctx = { signal: AbortSignal.timeout(5000) }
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

    await resolver.adapter([{ key: 'test' }], { signal: controller.signal })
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

    await resolver.adapter([{ key: 'test' }], { signal: controller.signal })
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
