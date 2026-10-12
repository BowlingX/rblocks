import { describe, expect, it, vi } from 'vitest'

import { defineComponent, defineResolverInput, field } from '#schema'

import { resolveActionFrom } from '../__tests__/resolver-helpers.js'
import {
  buildRefetchMaps,
  refetchDescriptor,
  runRefetch,
} from './render-shared.js'

const products = defineResolverInput<string>()({
  name: 'products',
  input: field.object({ sku: field.string() }),
})

const shelf = defineComponent({
  type: 'shelf',
  props: field.object({
    items: field.array(field.object({ product: field.external(products) })),
    featured: field.external(products, { select: (name) => ({ name }) }),
  }),
})

describe('runRefetch', () => {
  it('resolves fields inside arrays, and select fields only with their select', async () => {
    const resolve = resolveActionFrom({
      products: vi.fn(async (inputs: unknown[]) =>
        inputs.map((input) => `Product ${(input as { sku: string }).sku}`),
      ),
    })
    const maps = buildRefetchMaps(shelf)

    await expect(
      runRefetch(maps, resolve, 'items.0.product', { sku: 'a' }),
    ).resolves.toBe('Product a')
    await expect(
      runRefetch(maps, resolve, 'featured', { sku: 'b' }),
    ).rejects.toThrow('cannot be refetched in static render')
    await expect(
      runRefetch(
        maps,
        resolve,
        'featured',
        { sku: 'b' },
        refetchDescriptor(shelf, 'featured')?.select,
      ),
    ).resolves.toEqual({ name: 'Product b' })
  })
})
