import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import { defineComponent, defineResolverInput, field } from '#schema'

import { resolveActionFrom } from '../__tests__/resolver-helpers.js'
import { buildRefetchMaps, runRefetch } from './render-shared.js'

const products = defineResolverInput<string>()({
  name: 'products',
  input: field.object({ sku: field.string() }),
})

const images = defineResolverInput<string>()({
  name: 'images',
  input: field.object({ id: field.string() }),
})

const promo = defineComponent({
  type: 'promo',
  props: field.object({
    content: field.discriminatedUnion('kind', [
      z.object({ kind: z.literal('image'), media: field.external(images) }),
      z.object({ kind: z.literal('product'), media: field.external(products) }),
    ]),
  }),
})

const shelf = defineComponent({
  type: 'shelf',
  props: field.object({
    items: field.array(field.object({ product: field.external(products) })),
    featured: field.external(products, { select: (name) => ({ name }) }),
  }),
})

describe('runRefetch', () => {
  it('resolves fields inside arrays and rejects select fields', async () => {
    const resolve = resolveActionFrom({
      products: vi.fn(async (inputs: unknown[]) =>
        inputs.map((input) => `Product ${(input as { sku: string }).sku}`),
      ),
    })
    const maps = buildRefetchMaps(shelf, {})

    await expect(
      runRefetch(maps, resolve, 'items.0.product', { sku: 'a' }),
    ).resolves.toBe('Product a')
    await expect(
      runRefetch(maps, resolve, 'featured', { sku: 'b' }),
    ).rejects.toThrow('cannot be refetched in static render')
  })

  it('routes a path shared by union branches to the node branch resolver', async () => {
    const resolve = resolveActionFrom({
      images: vi.fn(async (inputs: unknown[]) => inputs.map(() => 'image')),
      products: vi.fn(async (inputs: unknown[]) => inputs.map(() => 'product')),
    })
    const maps = buildRefetchMaps(promo, {
      content: { kind: 'image', media: { id: 'a' } },
    })

    await expect(
      runRefetch(maps, resolve, 'content.media', { id: 'b' }),
    ).resolves.toBe('image')
  })
})
