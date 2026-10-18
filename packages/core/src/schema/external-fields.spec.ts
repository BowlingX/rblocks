// fallow-ignore-file code-duplication
// small resolver-input fixtures repeated across specs for isolation

import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import {
  collectExternalFields,
  defineComponent,
  defineResolver,
  defineResolverInput,
  field,
  mapWithConcurrency,
  resolveError,
  resolveErrorOf,
  unwrapZodSchema,
} from './index.js'

const imagesInput = defineResolverInput<null>()({
  name: 'images',
  input: field.object({ id: field.string({ label: 'Image ID' }) }),
})

const linksInput = defineResolverInput<null>()({
  name: 'links',
  input: field.object({ href: field.string() }),
})

const socialLinksInput = defineResolverInput<null>()({
  name: 'social-links',
  input: field.object({ platform: field.string() }),
})

const mediaInput = defineResolverInput<null>()({
  name: 'media',
  input: field.object({ assetId: field.string() }),
})

const apiInput = defineResolverInput<null>()({
  name: 'api',
  input: field.object({ endpoint: field.string() }),
})

const productsInput = defineResolverInput<null>()({
  name: 'products',
  input: field.object({ sku: field.string(), region: field.string() }),
})

const simpleInput = defineResolverInput<null>()({
  name: 'resolver',
  input: field.object({ key: field.string() }),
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
        image: field.external(imagesInput),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0]!.path).toEqual(['image'])
    expect(schema.externalFields[0]!.resolver).toBe('images')
  })

  it('finds nested external fields inside objects', () => {
    const schema = defineComponent({
      type: 'card',
      props: field.object({
        title: field.string(),
        cta: field.object({
          label: field.string(),
          link: field.external(linksInput),
        }),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0]!.path).toEqual(['cta', 'link'])
    expect(schema.externalFields[0]!.resolver).toBe('links')
  })

  it('finds multiple external fields at different depths', () => {
    const schema = defineComponent({
      type: 'page',
      props: field.object({
        hero: field.external(imagesInput),
        footer: field.object({
          copyright: field.string(),
          social: field.external(socialLinksInput),
        }),
      }),
    })

    expect(schema.externalFields).toHaveLength(2)
    expect(schema.externalFields[0]!.path).toEqual(['hero'])
    expect(schema.externalFields[0]!.resolver).toBe('images')
    expect(schema.externalFields[1]!.path).toEqual(['footer', 'social'])
    expect(schema.externalFields[1]!.resolver).toBe('social-links')
  })

  it('finds external fields inside arrays using wildcard path', () => {
    const schema = defineComponent({
      type: 'gallery',
      props: field.object({
        items: field.array(
          field.object({
            caption: field.string(),
            media: field.external(mediaInput),
          }),
        ),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0]!.path).toEqual(['items', '*', 'media'])
    expect(schema.externalFields[0]!.resolver).toBe('media')
  })

  it('handles optional external fields (wrapped in ZodOptional)', () => {
    const schema = defineComponent({
      type: 'banner',
      props: field.object({
        background: field.external(imagesInput).optional(),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0]!.path).toEqual(['background'])
    expect(schema.externalFields[0]!.resolver).toBe('images')
  })

  it('returns cached externalFields on the component schema', () => {
    const schema = defineComponent({
      type: 'test',
      props: field.object({
        data: field.external(apiInput),
      }),
    })

    expect(schema.externalFields).toBe(schema.externalFields)
  })

  it('preserves input schema on the descriptor', () => {
    const schema = defineComponent({
      type: 'product',
      props: field.object({
        details: field.external(productsInput),
      }),
    })

    const descriptor = schema.externalFields[0]!
    const unwrapped = unwrapZodSchema(descriptor.inputSchema)
    const shape = (unwrapped as unknown as { shape: Record<string, unknown> })
      .shape
    expect(shape).toHaveProperty('sku')
    expect(shape).toHaveProperty('region')
  })

  it('sets scope on external fields inside discriminatedUnion branches', () => {
    const schema = defineComponent({
      type: 'promo',
      props: field.object({
        content: field.discriminatedUnion('kind', [
          z.object({
            kind: z.literal('text'),
            label: field.string(),
          }),
          z.object({
            kind: z.literal('product'),
            product: field.external(productsInput),
          }),
        ]),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0]!.path).toEqual(['content', 'product'])
    expect(schema.externalFields[0]!.resolver).toBe('products')
    expect(schema.externalFields[0]!.branches).toEqual([
      { path: ['content'], key: 'kind', values: ['product'] },
    ])
  })

  it('does not set scope on external fields outside discriminatedUnion', () => {
    const schema = defineComponent({
      type: 'page',
      props: field.object({
        hero: field.external(imagesInput),
        content: field.discriminatedUnion('kind', [
          z.object({
            kind: z.literal('text'),
            label: field.string(),
          }),
          z.object({
            kind: z.literal('media'),
            media: field.external(mediaInput),
          }),
        ]),
      }),
    })

    expect(schema.externalFields).toHaveLength(2)
    expect(schema.externalFields[0]!.path).toEqual(['hero'])
    expect(schema.externalFields[0]!.branches).toBeUndefined()
    expect(schema.externalFields[1]!.path).toEqual(['content', 'media'])
    expect(schema.externalFields[1]!.branches).toEqual([
      { path: ['content'], key: 'kind', values: ['media'] },
    ])
  })

  it('collects external fields from multiple branches with different resolvers at the same path', () => {
    const schema = defineComponent({
      type: 'multi',
      props: field.object({
        content: field.discriminatedUnion('kind', [
          z.object({
            kind: z.literal('image'),
            data: field.external(imagesInput),
          }),
          z.object({
            kind: z.literal('media'),
            data: field.external(mediaInput),
          }),
        ]),
      }),
    })

    expect(schema.externalFields).toHaveLength(2)
    expect(schema.externalFields[0]!.path).toEqual(['content', 'data'])
    expect(schema.externalFields[0]!.resolver).toBe('images')
    expect(schema.externalFields[0]!.branches).toEqual([
      { path: ['content'], key: 'kind', values: ['image'] },
    ])
    expect(schema.externalFields[1]!.path).toEqual(['content', 'data'])
    expect(schema.externalFields[1]!.resolver).toBe('media')
    expect(schema.externalFields[1]!.branches).toEqual([
      { path: ['content'], key: 'kind', values: ['media'] },
    ])
  })

  it('finds external fields inside union branches', () => {
    const schema = defineComponent({
      type: 'block',
      props: field.object({
        content: field.union([
          field.object({
            label: field.string(),
          }),
          field.object({
            product: field.external(productsInput),
          }),
        ]),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0]!.path).toEqual(['content', 'product'])
    expect(schema.externalFields[0]!.resolver).toBe('products')
    expect(schema.externalFields[0]!.branches).toEqual([
      { path: ['content'], key: 'product' },
    ])
  })

  it('collects external fields from multiple union branches', () => {
    const schema = defineComponent({
      type: 'multi',
      props: field.object({
        content: field.union([
          field.object({
            image: field.external(imagesInput),
          }),
          field.object({
            media: field.external(mediaInput),
          }),
          field.object({
            label: field.string(),
          }),
        ]),
      }),
    })

    expect(schema.externalFields).toHaveLength(2)
    expect(schema.externalFields[0]!.path).toEqual(['content', 'image'])
    expect(schema.externalFields[0]!.resolver).toBe('images')
    expect(schema.externalFields[0]!.branches).toEqual([
      { path: ['content'], key: 'image' },
    ])
    expect(schema.externalFields[1]!.path).toEqual(['content', 'media'])
    expect(schema.externalFields[1]!.resolver).toBe('media')
    expect(schema.externalFields[1]!.branches).toEqual([
      { path: ['content'], key: 'media' },
    ])
  })

  it('scopes fields of a discriminated union nested as an option', () => {
    const schema = defineComponent({
      type: 'nested',
      props: field.object({
        content: z.discriminatedUnion('kind', [
          z.object({
            kind: z.literal('a'),
            media: field.external(imagesInput),
          }),
          z.discriminatedUnion('variant', [
            z.object({
              kind: z.literal('b'),
              variant: z.literal('x'),
              media: field.external(mediaInput),
            }),
            z.object({ kind: z.literal('b'), variant: z.literal('y') }),
          ]),
        ]),
      }),
    })

    expect(schema.externalFields.map((f) => f.branches)).toEqual([
      [{ path: ['content'], key: 'kind', values: ['a'] }],
      [
        { path: ['content'], key: 'kind', values: ['b'] },
        { path: ['content'], key: 'variant', values: ['x'] },
      ],
    ])
  })

  it('counts null for a nullable discriminator', () => {
    const schema = defineComponent({
      type: 'nullableKind',
      props: field.object({
        content: z.discriminatedUnion('kind', [
          z.object({
            kind: z.literal('a').nullable(),
            media: field.external(imagesInput),
          }),
          z.object({ kind: z.literal('b'), media: field.external(mediaInput) }),
        ]),
      }),
    })

    expect(schema.externalFields[0]!.branches).toEqual([
      { path: ['content'], key: 'kind', values: ['a', null] },
    ])
  })

  it('scopes an option whose discriminator is null', () => {
    const schema = defineComponent({
      type: 'nullable',
      props: field.object({
        content: z.discriminatedUnion('kind', [
          z.object({
            kind: z.literal(null),
            media: field.external(imagesInput),
          }),
          z.object({ kind: z.literal('b'), media: field.external(mediaInput) }),
        ]),
      }),
    })

    expect(schema.externalFields[0]!.branches).toEqual([
      { path: ['content'], key: 'kind', values: [null] },
    ])
  })

  it('rejects one external field path in several plain union options', () => {
    expect(() =>
      defineComponent({
        type: 'ambiguous',
        props: field.object({
          content: field.union([
            field.object({ data: field.external(imagesInput) }),
            field.object({ data: field.external(mediaInput) }),
          ]),
        }),
      }),
    ).toThrow('External field "content.data"')
  })

  it('accepts one union reused in several options of an outer union', () => {
    const media = field.discriminatedUnion('kind', [
      z.object({ kind: z.literal('image'), src: field.external(imagesInput) }),
      z.object({ kind: z.literal('video'), src: field.external(mediaInput) }),
    ])
    const schema = defineComponent({
      type: 'layouts',
      props: field.object({
        content: field.discriminatedUnion('layout', [
          z.object({ layout: z.literal('a'), media }),
          z.object({ layout: z.literal('b'), media }),
        ]),
      }),
    })

    expect(schema.externalFields).toHaveLength(4)
  })

  it('finds external fields in nested union inside array', () => {
    const schema = defineComponent({
      type: 'list',
      props: field.object({
        items: field.array(
          field.union([
            field.object({
              text: field.string(),
            }),
            field.object({
              link: field.external(linksInput),
            }),
          ]),
        ),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0]!.path).toEqual(['items', '*', 'link'])
    expect(schema.externalFields[0]!.resolver).toBe('links')
    expect(schema.externalFields[0]!.branches).toEqual([
      { path: ['items', '*'], key: 'link' },
    ])
  })

  it('works with collectExternalFields directly on a sub-schema', () => {
    const subSchema = field.object({
      nested: field.external(simpleInput),
    })

    const results = collectExternalFields(subSchema)
    expect(results).toHaveLength(1)
    expect(results[0]!.path).toEqual(['nested'])
  })
})

describe('defineResolver', () => {
  it('creates a resolver definition with resolve function', () => {
    const input = defineResolverInput<{ value: string }>()({
      name: 'test',
      input: field.object({ id: field.string() }),
    })
    const resolver = defineResolver(input, {
      resolve: async (input) => ({ value: input.id }),
    })

    expect(resolver.name).toBe('test')
    expect(resolver.inputSchema).toHaveProperty('shape')
    expect(resolver.adapter).toBeTypeOf('function')
  })

  it('creates a resolver definition with load (batch) function', () => {
    const input = defineResolverInput<{ value: string }>()({
      name: 'batch-test',
      input: field.object({ id: field.string() }),
    })
    const resolver = defineResolver(input, {
      load: async (inputs) => inputs.map((i) => ({ value: i.id })),
    })

    expect(resolver.name).toBe('batch-test')
    expect(resolver.adapter).toBeTypeOf('function')
  })

  it('adapter delegates to resolve for per-item resolvers', async () => {
    const input = defineResolverInput<{ weather: string }>()({
      name: 'per-item',
      input: field.object({ city: field.string() }),
    })
    const resolver = defineResolver(input, {
      resolve: async (input) => ({ weather: `sunny in ${input.city}` }),
    })

    const results = await resolver.adapter(
      [{ city: 'berlin' }, { city: 'tokyo' }],
      {
        signal: AbortSignal.timeout(5000),
      },
    )

    expect(results).toEqual([
      { weather: 'sunny in berlin' },
      { weather: 'sunny in tokyo' },
    ])
  })

  it('fails only the inputs whose resolve rejects', async () => {
    const input = defineResolverInput<string>()({
      name: 'per-item-failing',
      input: field.object({ city: field.string() }),
    })
    const resolver = defineResolver(input, {
      resolve: async ({ city }) => {
        if (city === 'atlantis') throw new Error('No such city')
        return city
      },
    })

    const results = await resolver.adapter(
      [{ city: 'atlantis' }, { city: 'tokyo' }],
      { signal: AbortSignal.timeout(5000) },
    )

    expect(results).toEqual([resolveError('No such city'), 'tokyo'])
  })

  it('adapter delegates to load for batch resolvers', async () => {
    const input = defineResolverInput<{ price: string }>()({
      name: 'batch',
      input: field.object({ sku: field.string() }),
    })
    const resolver = defineResolver(input, {
      load: async (inputs) =>
        inputs.map((i) => ({ price: `$${i.sku.length}` })),
    })

    const results = await resolver.adapter([{ sku: 'ABC' }, { sku: 'XY' }], {
      signal: AbortSignal.timeout(5000),
    })

    expect(results).toEqual([{ price: '$3' }, { price: '$2' }])
  })

  it('hands load only parsed inputs and fails the invalid ones', async () => {
    const input = defineResolverInput<{ sku: string }>()({
      name: 'batch',
      input: field.object({ sku: field.string() }),
    })
    const resolver = defineResolver(input, { load: async (inputs) => inputs })

    const results = await resolver.adapter(
      [{ sku: 'ABC', extra: 'x' }, { sku: 1 }],
      { signal: AbortSignal.timeout(5000) },
    )

    expect(results[0]).toEqual({ sku: 'ABC' })
    expect(resolveErrorOf(results[1])).toMatch(
      /Invalid input for resolver "batch"/u,
    )
  })

  it('forwards ctx from adapter context to resolve callback', async () => {
    const input = defineResolverInput<null>()({
      name: 'ctx-test',
      input: field.object({ key: field.string() }),
    })
    let received: unknown = 'not-set'
    const resolver = defineResolver(input, {
      resolve: async (_input, ctx: { userId: string }) => {
        received = ctx
        return null
      },
    })

    await resolver.adapter([{ key: 'test' }], {
      signal: AbortSignal.timeout(5000),
      ctx: { userId: 'u1' },
    })
    expect(received).toEqual({ userId: 'u1' })
  })

  it('hands resolve the request signal and refresh flag', async () => {
    const input = defineResolverInput<null>()({
      name: 'signal-test',
      input: field.object({ key: field.string() }),
    })
    let received: unknown = 'not-set'
    const resolver = defineResolver(input, {
      resolve: async (_input, _ctx, options) => {
        received = options
        return null
      },
    })
    const signal = AbortSignal.timeout(5000)

    await resolver.adapter([{ key: 'test' }], { signal, refresh: true })
    expect(received).toEqual({ signal, refresh: true })
  })

  it('forwards ctx from adapter context to load callback', async () => {
    const input = defineResolverInput<null>()({
      name: 'ctx-test',
      input: field.object({ key: field.string() }),
    })
    let received: unknown = 'not-set'
    const resolver = defineResolver(input, {
      load: async (_inputs, ctx: { userId: string }) => {
        received = ctx
        return [null]
      },
    })

    await resolver.adapter([{ key: 'test' }], {
      signal: AbortSignal.timeout(5000),
      ctx: { userId: 'u2' },
    })
    expect(received).toEqual({ userId: 'u2' })
  })
})

describe('field.external with ResolverDefinition', () => {
  it('accepts a resolver definition and extracts name + inputSchema', () => {
    const input = defineResolverInput<{ price: number }>()({
      name: 'products',
      input: field.object({ sku: field.string({ label: 'SKU' }) }),
    })
    const resolver = defineResolver(input, {
      resolve: async (input) => ({ price: input.sku.length }),
    })

    const schema = defineComponent({
      type: 'product',
      props: field.object({
        details: field.external(resolver),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0]!.path).toEqual(['details'])
    expect(schema.externalFields[0]!.resolver).toBe('products')
  })

  it('accepts a ResolverInput directly', () => {
    const input = defineResolverInput<{ price: number }>()({
      name: 'products',
      input: field.object({ sku: field.string({ label: 'SKU' }) }),
    })

    const schema = defineComponent({
      type: 'product',
      props: field.object({
        details: field.external(input),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0]!.path).toEqual(['details'])
    expect(schema.externalFields[0]!.resolver).toBe('products')
  })

  it('preserves input schema from resolver definition', () => {
    const input = defineResolverInput<null>()({
      name: 'api',
      input: field.object({
        endpoint: field.string(),
        region: field.string(),
      }),
    })
    const resolver = defineResolver(input, {
      resolve: async () => null,
    })

    const schema = defineComponent({
      type: 'test',
      props: field.object({
        data: field.external(resolver),
      }),
    })

    const unwrapped = unwrapZodSchema(schema.externalFields[0]!.inputSchema)
    const shape = (
      unwrapped as unknown as {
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
    const input = defineResolverInput<{ value: string }>()({
      name: 'test',
      input: field.object({ id: field.string() }),
    })
    const resolver = defineResolver(input, {
      concurrency: 3,
      resolve: async (input) => ({ value: input.id }),
    })

    expect(resolver.concurrency).toBe(3)
  })

  it('adapter respects default concurrency from resolver definition', async () => {
    let active = 0
    let maxActive = 0

    const input = defineResolverInput<{ value: string }>()({
      name: 'test',
      input: field.object({ id: field.string() }),
    })
    const resolver = defineResolver(input, {
      concurrency: 2,
      resolve: async (input) => {
        active++
        maxActive = Math.max(maxActive, active)
        await new Promise((r) => setTimeout(r, 10))
        active--
        return { value: input.id }
      },
    })

    const items = Array.from({ length: 6 }, (_, i) => ({ id: `item-${i}` }))
    await resolver.adapter(items, {
      signal: AbortSignal.timeout(5000),
    })

    expect(maxActive).toBe(2)
  })

  it('context.concurrency overrides resolver default', async () => {
    let active = 0
    let maxActive = 0

    const input = defineResolverInput<{ value: string }>()({
      name: 'test',
      input: field.object({ id: field.string() }),
    })
    const resolver = defineResolver(input, {
      concurrency: 2,
      resolve: async (input) => {
        active++
        maxActive = Math.max(maxActive, active)
        await new Promise((r) => setTimeout(r, 10))
        active--
        return { value: input.id }
      },
    })

    const items = Array.from({ length: 6 }, (_, i) => ({ id: `item-${i}` }))
    await resolver.adapter(items, {
      signal: AbortSignal.timeout(5000),
      concurrency: 1,
    })

    expect(maxActive).toBe(1)
  })

  it('batch (load) resolver ignores concurrency (single call)', async () => {
    let callCount = 0

    const input = defineResolverInput<{ value: string }>()({
      name: 'test',
      input: field.object({ id: field.string() }),
    })
    const resolver = defineResolver(input, {
      concurrency: 2,
      load: async (inputs) => {
        callCount++
        return inputs.map((i) => ({ value: i.id }))
      },
    })

    const items = Array.from({ length: 6 }, (_, i) => ({ id: `item-${i}` }))
    const results = await resolver.adapter(items, {
      signal: AbortSignal.timeout(5000),
    })

    expect(callCount).toBe(1)
    expect(results).toHaveLength(6)
  })
})
