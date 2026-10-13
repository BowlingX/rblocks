import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import type { CollectionQuery } from '#content/collections/batch.js'
import type { ExternalFieldMeta } from '#schema/types.js'

import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'
import { defineResolverInput, resolveErrorOf } from '#schema/resolvers.js'
import { getFieldMeta } from '#schema/schema-utils.js'

import type { CollectionQueryConfig } from './config.js'

import { itemReference } from '../reference/helpers.js'
import { reference } from '../reference/reference.js'
import { collectionPick } from './collection-pick.js'
import { collectionQuery } from './collection-query.js'
import {
  type CollectionResolverOptions,
  createCollectionResolver,
} from './resolver.js'

const stock = defineResolverInput<number>()({
  name: 'stock',
  input: z.object({ sku: z.string() }),
})

const categories = defineCollection({
  name: 'categories',
  titleField: 'name',
  publicRead: true,
  parentField: 'parent',
  fields: z.object({
    name: field.string(),
    parent: reference('categories', { index: true }),
  }),
})

const products = defineCollection({
  name: 'products',
  titleField: 'title',
  publicRead: true,
  fields: z.object({
    title: field.string({ index: true }),
    category: reference(categories, { index: true }),
    stock: field.external(stock),
  }),
})

const [a, b, c] = [
  '01a12fcb-f7c1-7212-aa25-f4c047f8b9ee',
  '01a12fcb-f7e1-7582-8622-efa9d3fd6282',
  '01a12fcb-f7e1-76aa-999c-2514298e86bb',
]

const item = (id: string, sku = id) => ({
  id,
  data: { title: id, category: null, stock: { sku } },
  revision: 1,
  status: 'published' as const,
  orderIndex: null,
  createdAt: '2026-10-12T00:00:00Z',
  updatedAt: '2026-10-12T00:00:00Z',
  publishedAt: null,
  tree: null,
})

const configOf = (schema: z.ZodType) =>
  (getFieldMeta(schema) as ExternalFieldMeta)
    .resolverConfig as CollectionQueryConfig

const list = configOf(
  collectionQuery(products, {
    resolve: ['stock'],
    editable: { where: ['category'], first: { max: 50 } },
  }),
)
const pick = configOf(collectionPick(products, { max: 3 }))

type Read = CollectionResolverOptions['read']

function setup(read: Read) {
  const resolve = vi.fn(async (requests: { inputs: unknown[] }[]) =>
    requests.map(({ inputs }) => ({ data: inputs.map(() => 7) })),
  )
  const resolver = createCollectionResolver({
    collection: (name) => ({ categories, products })[name],
    read,
    props: { resolve },
    declared: (config) => config.kind === 'pick' || config.first === 10,
  })
  const run = (inputs: unknown[]) =>
    resolver.adapter(inputs, { signal: new AbortController().signal })
  return { run, resolve }
}

const pages =
  (
    pageOf: (query: CollectionQuery) => ReturnType<typeof item>[] | Error,
  ): Read =>
  async (queries) =>
    queries.map((query) => {
      const items = pageOf(query)
      return items instanceof Error
        ? { status: 'rejected', reason: items }
        : { status: 'fulfilled', value: { items, nextCursor: null } }
    })

describe('createCollectionResolver', () => {
  it('reads equal queries once, however their stored values are written', async () => {
    const read = vi.fn(pages(() => [item(a)]))
    const { run, resolve } = setup(read)
    const where = { category: [itemReference('categories', c)] }
    const results = await run([
      { value: { first: 2, where }, config: list },
      { value: { where, first: 2 }, config: list },
    ])
    expect(read).toHaveBeenCalledOnce()
    expect(read.mock.calls[0]?.[0]).toEqual([
      expect.objectContaining({
        where: { category: { within: [c] } },
        first: 2,
      }),
    ])
    expect(results).toEqual([
      {
        items: [
          expect.objectContaining({
            props: { stock: expect.objectContaining({ data: 7 }) },
          }),
        ],
        nextCursor: null,
      },
      expect.anything(),
    ])
    expect(resolve).toHaveBeenCalledOnce()
  })

  it('keeps the items below the chosen tree items unless editors switch that off, and skips an empty choice', async () => {
    const read = vi.fn(pages(() => []))
    const { run } = setup(read)
    const where = {
      category: [c, a, c].map((id) => itemReference('categories', id)),
    }
    await run([
      { value: { where }, config: list },
      { value: { where, within: { category: false } }, config: list },
      { value: { where: { category: [] }, first: 3 }, config: list },
    ])
    expect(read.mock.calls[0]?.[0]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ where: { category: { within: [c, a] } } }),
        expect.objectContaining({ where: { category: { in: [c, a] } } }),
        expect.objectContaining({ where: undefined, first: 3 }),
      ]),
    )
  })

  it('fails only the inputs of a failing query, and inputs the app does not declare', async () => {
    const { run } = setup(
      pages((query) =>
        query.first === 1 ? new Error('Field not indexed') : [],
      ),
    )
    const results = await run([
      { value: { first: 1 }, config: list },
      { value: { first: 2 }, config: list },
      { value: {}, config: { ...list, first: 400 } },
    ])
    expect(results.map((result) => resolveErrorOf(result) ?? 'ok')).toEqual([
      'Field not indexed',
      'ok',
      'The app declares no such collection field',
    ])
  })

  it('lists picked items in pick order, leaving out those not returned', async () => {
    const { run } = setup(pages(() => [item(c), item(a)]))
    const [picked] = await run([
      {
        value: {
          items: [b, a, c].map((id) => itemReference('products', id)),
        },
        config: pick,
      },
    ])
    expect(
      (picked as { items: { id: string }[] }).items.map(({ id }) => id),
    ).toEqual([a, c])
  })
})
