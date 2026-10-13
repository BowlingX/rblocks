import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import { itemReference } from '#fields/reference/helpers.js'
import { reference } from '#fields/reference/reference.js'
import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

import { createCollectionBatchReader } from './batch.js'

const categories = defineCollection({
  name: 'categories',
  titleField: 'name',
  fields: z.object({ name: field.string() }),
})

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  fields: z.object({
    title: field.string({ index: true }),
    featured: field.boolean({ index: true }),
    category: reference(categories, { index: true }),
  }),
})

const row = (id: string, data: unknown, extra: object = {}) => ({
  rowId: id,
  revision: 1,
  status: 'published',
  orderIndex: null,
  createdAt: '2026-10-01T00:00:00Z',
  updatedAt: '2026-10-01T00:00:00Z',
  publishedAt: '2026-10-01T00:00:00Z',
  liveData: data,
  ...extra,
})

const news = '01a130b5-ef34-7000-8000-000000000001'

function readerOf(respond: (variables: Record<string, unknown>) => unknown) {
  const fetchFn = vi.fn<typeof fetch>(async (_url, init) =>
    Response.json(respond(JSON.parse(String(init?.body)).variables)),
  )
  const read = createCollectionBatchReader(
    {
      endpoint: 'http://cms/api/graphql',
      tokens: { getAccessToken: async () => 'token', invalidate: vi.fn() },
      fetchFn,
    },
    { categories, posts },
  )
  return { read, fetchFn }
}

describe('createCollectionBatchReader', () => {
  it('reads queries with the same fields and normalized paths in one request, each set in its own, in query order', async () => {
    const category = itemReference('categories', news)
    const { read, fetchFn } = readerOf((variables) => ({
      data: {
        collectionItemsBatch: (variables['queries'] as { first: number }[]).map(
          ({ first }) => ({
            items: [
              row(
                first === 2 ? 'b' : 'a',
                { title: 'A', category },
                {
                  referencedItemsList: [row(news, { name: 'News' })],
                },
              ),
            ],
          }),
        ),
      },
    }))
    const teaser = { fields: ['category', 'title'], expand: ['category'] }

    const settled = await read([
      { collection: 'posts', ...teaser },
      { collection: 'posts', fields: ['title'] },
      {
        collection: 'posts',
        fields: teaser.fields,
        expand: [{ path: 'category' }],
        first: 1,
      },
    ])

    expect(fetchFn).toHaveBeenCalledTimes(2)
    const sent = fetchFn.mock.calls.map(
      ([, init]) => JSON.parse(String(init?.body)).variables,
    )
    expect(sent).toContainEqual(
      expect.objectContaining({
        fields: ['category', 'title'],
        expand: [{ path: ['category'], fields: null, expand: [] }],
        queries: [
          expect.objectContaining({ first: 51 }),
          expect.objectContaining({ first: 2 }),
        ],
      }),
    )
    expect(
      settled.map((result) =>
        result.status === 'fulfilled'
          ? result.value.items.map((item) => [item.id, item.data])
          : null,
      ),
    ).toEqual([
      [
        [
          'a',
          {
            title: 'A',
            category: {
              ...category,
              item: expect.objectContaining({ data: { name: 'News' } }),
            },
          },
        ],
      ],
      [['a', { title: 'A' }]],
      [
        [
          'b',
          {
            title: 'A',
            category: {
              ...category,
              item: expect.objectContaining({ data: { name: 'News' } }),
            },
          },
        ],
      ],
    ])
  })

  it('reads each query on its own when the batch fails, so only failing queries fail', async () => {
    const { read } = readerOf((variables) => {
      if (variables['queries']) return { errors: [{ message: 'batch' }] }
      return variables['first'] === 2
        ? { errors: [{ message: 'Field not indexed' }] }
        : { data: { collectionItemsList: [row('a', { title: 'A' })] } }
    })

    const settled = await read([
      { collection: 'posts', fields: ['title'] },
      { collection: 'posts', first: 1 },
    ])

    expect(settled).toEqual([
      expect.objectContaining({ status: 'fulfilled' }),
      {
        status: 'rejected',
        reason: expect.objectContaining({
          message: expect.stringContaining('Field not indexed'),
        }),
      },
    ])
  })
})
