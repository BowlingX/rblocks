import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as z from 'zod'

import { itemReference } from '#fields/reference/helpers.js'
import { reference } from '#fields/reference/reference.js'
import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

import type { CollectionItem } from './types.js'

import { createCollectionClient } from './client.js'

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  fields: z.object({
    title: field.string({ index: true }),
    featured: field.boolean({ index: true }),
  }),
})

const row = (id: string, data: unknown) => ({
  rowId: id,
  revision: 1,
  status: 'published',
  orderIndex: null,
  createdAt: '2026-10-01T00:00:00Z',
  updatedAt: '2026-10-01T00:00:00Z',
  publishedAt: '2026-10-01T00:00:00Z',
  liveData: data,
})

function clientFor(...responses: unknown[]) {
  const fetchFn = vi.fn<typeof fetch>(async () => {
    const next = responses.shift()
    return next instanceof Response ? next : Response.json(next)
  })
  const tokens = {
    getAccessToken: vi.fn(async () => 'token'),
    invalidate: vi.fn(),
  }
  const onInvalidItem = vi.fn()
  const client = createCollectionClient(
    posts,
    {
      endpoint: 'http://cms/api/graphql',
      tokens,
      fetchFn,
    },
    { onInvalidItem },
  )
  const variables = (call = 0) =>
    JSON.parse(String(fetchFn.mock.calls[call]?.[1]?.body)).variables
  return { client, fetchFn, tokens, onInvalidItem, variables }
}

describe('collection client', () => {
  it('reads one page of live items, parsed with the schema, and the cursor of the next', async () => {
    const { client, onInvalidItem, variables } = clientFor({
      data: {
        collectionItemsList: [
          row('a', { title: 'A' }),
          row('b', { title: 7 }),
          row('c', { title: 'C', featured: true }),
          row('d', { title: 'D' }),
        ],
      },
    })

    const page = await client.find({
      where: { featured: false },
      orderBy: 'title',
      direction: 'desc',
      first: 3,
    })

    expect(variables()).toMatchObject({
      collection: 'posts',
      published: true,
      filter: { featured: false },
      sort: 'title',
      desc: true,
      first: 4,
    })
    expect(page.items.map((item) => [item.id, item.data])).toEqual([
      ['a', { title: 'A', featured: false }],
      ['c', { title: 'C', featured: true }],
    ])
    expect(onInvalidItem).toHaveBeenCalledWith('b', expect.any(z.ZodError))
    expect(page.nextCursor).toBe('c')
  })

  it('reads only the named fields and parses just those', async () => {
    const { client, onInvalidItem, variables } = clientFor({
      data: { collectionItemsList: [row('a', { featured: true })] },
    })

    const page = await client.find({ fields: ['featured'] })

    expect(variables()).toMatchObject({ fields: ['featured'] })
    expect(page.items.map((item) => item.data)).toEqual([{ featured: true }])
    expect(onInvalidItem).not.toHaveBeenCalled()
  })

  it('iterates every item with for await', async () => {
    const { client } = clientFor({
      data: {
        collectionItemsList: [
          row('a', { title: 'A' }),
          row('b', { title: 'B' }),
        ],
      },
    })
    const titles: string[] = []
    for await (const item of client) titles.push(item.data.title)
    expect(titles).toEqual(['A', 'B'])
  })

  it('returns a relevance search as a single page', async () => {
    const { client } = clientFor({
      data: {
        collectionItemsList: [
          row('a', { title: 'A' }),
          row('b', { title: 'B' }),
        ],
      },
    })
    const page = await client.find({ search: 'a', first: 1 })
    expect(page).toMatchObject({ items: [{ id: 'a' }], nextCursor: null })
  })

  it('replaces a refused token once', async () => {
    const { client, tokens, fetchFn } = clientFor(
      new Response(JSON.stringify({ errors: [{ message: 'no' }] }), {
        status: 401,
      }),
      { data: { collectionItemsCount: 3 } },
    )
    expect(await client.count()).toBe(3)
    expect(tokens.invalidate).toHaveBeenCalledOnce()
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })

  it('validates every imported item before the first request', async () => {
    const { client, fetchFn } = clientFor()
    await expect(
      client.import([{ title: 'A' }, { title: 3 } as never]),
    ).rejects.toBeInstanceOf(z.ZodError)
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('reads the items of expanded references in the same request, null for those it did not return', async () => {
    const categories = defineCollection({
      name: 'categories',
      titleField: 'name',
      fields: z.object({ name: field.string() }),
    })
    const articles = defineCollection({
      name: 'articles',
      titleField: 'title',
      fields: z.object({
        title: field.string(),
        category: reference(categories),
        related: reference(categories, { multiple: true }),
      }),
    })
    const [news, gone] = [
      '01a12fcb-f7c1-7212-aa25-f4c047f8b9ee',
      '01a12fcb-f7e1-7582-8622-efa9d3fd6282',
    ]
    const fetchFn = vi.fn<typeof fetch>(async () =>
      Response.json({
        data: {
          collectionItemsList: [
            {
              ...row('a', {
                title: 'Hello',
                category: itemReference('categories', news),
                related: [
                  itemReference('categories', gone),
                  itemReference('categories', news),
                ],
              }),
              referencedItemsList: [row(news, { name: 'News' })],
            },
          ],
        },
      }),
    )
    const client = createCollectionClient(articles, {
      endpoint: 'http://cms/api/graphql',
      tokens: { getAccessToken: async () => 'token', invalidate: vi.fn() },
      fetchFn,
    })

    const {
      items: [article],
    } = await client.find({ expand: ['category', 'related'] })

    expect(
      JSON.parse(String(fetchFn.mock.calls[0]?.[1]?.body)).variables,
    ).toMatchObject({ expand: ['category', 'related'], withExpand: true })
    expect(article?.data.category?.item?.data).toEqual({ name: 'News' })
    expect(article?.data.related.map((ref) => ref.item?.id ?? null)).toEqual([
      null,
      news,
    ])
    expectTypeOf<
      NonNullable<NonNullable<typeof article>['data']['category']>['item']
    >().toEqualTypeOf<CollectionItem<typeof categories> | null>()
  })
})
