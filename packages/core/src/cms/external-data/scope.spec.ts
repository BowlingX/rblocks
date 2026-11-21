import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { productsInput } from '#cms/__tests__/static-render-fixtures.jsx'
import { defineComponent, field } from '#schema'

import { anyExternalFieldInScope } from './scope.js'

const catalog = defineComponent({
  type: 'catalog',
  props: field.object({
    featured: field.external(productsInput).nullable(),
    items: field.array(
      field.object({ product: field.external(productsInput).nullable() }),
    ),
  }),
})

const teaser = defineComponent({
  type: 'teaser',
  props: field.object({
    content: field.discriminatedUnion('kind', [
      z.object({ kind: z.literal('text'), text: field.string() }),
      z.object({
        kind: z.literal('product'),
        product: field.external(productsInput).nullable(),
      }),
    ]),
  }),
})

const product = { sku: 'A' }

describe('anyExternalFieldInScope', () => {
  it.each([
    [
      false,
      'an unset input and an empty list',
      catalog,
      { featured: null, items: [] },
    ],
    [
      false,
      'list items without an input',
      catalog,
      { items: [{ product: null }, {}] },
    ],
    [true, 'a set input', catalog, { featured: product, items: [] }],
    [
      true,
      'one list item with an input',
      catalog,
      { items: [{}, { product }] },
    ],
    [
      true,
      'the chosen option with an input',
      teaser,
      { content: { kind: 'product', product } },
    ],
    [
      false,
      'the chosen option without an input',
      teaser,
      { content: { kind: 'product', product: null } },
    ],
    [
      false,
      'an input under another option',
      teaser,
      { content: { kind: 'text', product } },
    ],
  ])('is %s for %s', (expected, _name, schema, props) => {
    expect(anyExternalFieldInScope(schema, props)).toBe(expected)
  })
})
