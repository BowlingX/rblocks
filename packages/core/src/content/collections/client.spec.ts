import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as z from 'zod'

import { itemReference } from '#fields/reference/helpers.js'
import { reference } from '#fields/reference/reference.js'
import { type CollectionSchema, defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

import type { CollectionItem } from './types.js'

import { createCollectionClient } from './client.js'
import { readCollections, referencedCollections, withinKeys } from './expand.js'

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

function clientOf<C extends CollectionSchema>(
  collection: C,
  ...responses: unknown[]
) {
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
    collection,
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

const clientFor = (...responses: unknown[]) => clientOf(posts, ...responses)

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

  it('pages lists of one item', async () => {
    const { client, variables } = clientFor({
      data: {
        collectionItemsList: [
          row('a', { title: 'A' }),
          row('b', { title: 'B' }),
        ],
      },
    })
    const page = await client.find({ first: 1 })
    expect(variables()).toMatchObject({ first: 2 })
    expect(page).toMatchObject({ items: [{ id: 'a' }], nextCursor: 'a' })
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
    const { client, variables } = clientOf(articles, {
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
    })

    const {
      items: [article],
    } = await client.find({ expand: ['category', 'related'] })

    expect(variables()).toMatchObject({
      expand: ['category', 'related'],
      withExpand: true,
    })
    expect(article?.data.category?.item?.data).toEqual({ name: 'News' })
    expect(article?.data.related.map((ref) => ref.item?.id ?? null)).toEqual([
      null,
      news,
    ])
    expectTypeOf<
      NonNullable<NonNullable<typeof article>['data']['category']>['item']
    >().toEqualTypeOf<CollectionItem<typeof categories> | null>()
  })

  it('reads the referenced items of a reference that names its own collection', async () => {
    const categories = defineCollection({
      name: 'categories',
      titleField: 'name',
      fields: z.object({
        name: field.string(),
        parent: reference('categories'),
      }),
    })
    const parent = '01a12fcb-f7c1-7212-aa25-f4c047f8b9ee'
    const { client } = clientOf(categories, {
      data: {
        collectionItemsList: [
          {
            ...row('a', {
              name: 'Child',
              parent: itemReference('categories', parent),
            }),
            referencedItemsList: [row(parent, { name: 'Root', parent: null })],
          },
        ],
      },
    })

    const {
      items: [child],
    } = await client.find({ expand: ['parent'] })

    expect(child?.data.parent?.item?.data.name).toBe('Root')
    expectTypeOf<
      NonNullable<NonNullable<typeof child>['data']['parent']>['item']
    >().toEqualTypeOf<CollectionItem<typeof categories> | null>()
  })

  it('expands dot paths in the same request, sending the paths they pass through', async () => {
    const categories = defineCollection({
      name: 'categories',
      titleField: 'name',
      fields: z.object({
        name: field.string(),
        parent: reference('categories'),
      }),
    })
    const articles = defineCollection({
      name: 'articles',
      titleField: 'title',
      fields: z.object({
        title: field.string(),
        category: reference(categories),
      }),
    })
    const [leaf, root] = [
      '01a12fcb-f7c1-7212-aa25-f4c047f8b9ee',
      '01a12fcb-f7e1-7582-8622-efa9d3fd6282',
    ]
    const { client, variables } = clientOf(articles, {
      data: {
        collectionItemsList: [
          {
            ...row('a', {
              title: 'Hello',
              category: itemReference('categories', leaf),
            }),
            referencedItemsList: [
              row(leaf, {
                name: 'Leaf',
                parent: itemReference('categories', root),
              }),
              row(root, { name: 'Root', parent: null }),
            ],
          },
        ],
      },
    })

    const {
      items: [article],
    } = await client.find({ expand: ['category.parent'] })

    expect(variables()).toMatchObject({
      expand: ['category', 'category.parent'],
    })
    expect(article?.data.category?.item?.data.parent?.item?.data.name).toBe(
      'Root',
    )
    expectTypeOf<
      NonNullable<
        NonNullable<
          NonNullable<NonNullable<typeof article>['data']['category']>['item']
        >['data']['parent']
      >['item']
    >().toEqualTypeOf<CollectionItem<typeof categories> | null>()
    expect(referencedCollections(articles, ['category.parent'])).toEqual([
      categories,
    ])
    await expect(
      client.find({ expand: ['category.parent.parent.parent' as never] }),
    ).rejects.toThrow('more than 3 references deep')
    await expect(
      client.find({ expand: ['category.name' as never] }),
    ).rejects.toThrow('does not follow reference fields')
  })

  it('reads where items sit in a tree and, with $ancestors, the items above them', async () => {
    const topics = defineCollection({
      name: 'topics',
      titleField: 'name',
      parentField: 'parent',
      slugField: 'slug',
      fields: z.object({
        name: field.string(),
        slug: field.string(),
        parent: reference('topics', { index: true }),
      }),
    })
    const articles = defineCollection({
      name: 'articles',
      titleField: 'title',
      fields: z.object({
        title: field.string(),
        topic: reference(topics, { index: true }),
      }),
    })
    const [root, leaf] = [
      '01a12fcb-f7c1-7212-aa25-f4c047f8b9ee',
      '01a12fcb-f7e1-7582-8622-efa9d3fd6282',
    ]
    const topic = (id: string, name: string, ids: string[]) => ({
      ...row(id, {
        name,
        slug: name.toLowerCase(),
        parent: ids.length > 1 ? itemReference('topics', root) : null,
      }),
      treePath: ids,
      slugPath: ids.length > 1 ? 'travel/islands' : 'travel',
    })
    const { client, variables } = clientOf(articles, {
      data: {
        collectionItemsList: [
          {
            ...row('a', {
              title: 'Hello',
              topic: itemReference('topics', leaf),
            }),
            referencedItemsList: [
              {
                ...topic(leaf, 'Islands', [root, leaf]),
                ancestorsList: [topic(root, 'Travel', [root])],
              },
            ],
          },
        ],
      },
    })

    const {
      items: [article],
    } = await client.find({ expand: ['topic.$ancestors'] })

    expect(variables()).toMatchObject({
      expand: ['topic'],
      withExpand: true,
      withAncestors: false,
      withReferencedAncestors: true,
    })
    const item = article?.data.topic?.item
    expect(item?.tree).toEqual({
      ids: [root, leaf],
      slugPath: 'travel/islands',
    })
    expect(item?.ancestors.map(({ data }) => data.name)).toEqual(['Travel'])
    expect(article?.tree).toBeNull()
    expectTypeOf(item!.ancestors).toEqualTypeOf<
      CollectionItem<typeof topics>[]
    >()
    expect(
      readCollections(articles, {
        subtrees: withinKeys({ topic: { within: root } }),
      }),
    ).toEqual([articles, topics])
    await expect(
      client.find({ expand: ['$ancestors' as never] }),
    ).rejects.toThrow('collection "articles" is no tree')
    await expect(
      client.find({ expand: ['topic.$ancestors.parent' as never] }),
    ).rejects.toThrow('does not follow reference fields')
  })
})
