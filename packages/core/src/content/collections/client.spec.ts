import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

import { createCollectionClient } from './client.js'
import { collectionLookupResolver } from './lookup.js'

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
})

describe('collection lookup', () => {
  it('searches items by title and resolves picked ids', async () => {
    const { client, variables } = clientFor(
      { data: { collectionItemsList: [row('a', { title: 'Alpha' })] } },
      { data: { collectionItemsList: [row('b', { title: 'Beta' })] } },
    )
    const resolver = collectionLookupResolver(client)
    const signal = new AbortController().signal

    expect(await resolver.search('al', { limit: 5, signal })).toEqual([
      { value: 'a', label: 'Alpha', description: undefined },
    ])
    expect(await resolver.resolve(['b'], { signal })).toEqual([
      { value: 'b', label: 'Beta', description: undefined },
    ])
    expect(variables(0)).toMatchObject({ search: 'al', first: 5 })
    expect(variables(1)).toMatchObject({ filter: { $id: { in: ['b'] } } })
  })
})
