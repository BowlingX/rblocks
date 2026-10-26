import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as z from 'zod'

import { withSignal } from '#content/source.js'
import { itemReference } from '#fields/reference/helpers.js'
import { reference } from '#fields/reference/reference.js'
import { type CollectionSchema, defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

import type { CollectionClientOptions } from './page-reader.js'
import type {
  CollectionItem,
  CollectionWriteReceipt,
  ReferrerFieldKey,
} from './types.js'

import { createCollectionClient } from './client.js'
import { expandPaths, readCollections, withinKeys } from './expand.js'
import { WrittenItemUnreadableError } from './written-item-unreadable-error.js'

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
  return clientWith(collection, {}, ...responses)
}

function clientWith<C extends CollectionSchema, R extends boolean = false>(
  collection: C,
  options: CollectionClientOptions & { receipts?: R },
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
    { onInvalidItem, ...options },
  )
  const variables = (call = 0) =>
    JSON.parse(String(fetchFn.mock.calls[call]?.[1]?.body)).variables
  return { client, fetchFn, tokens, onInvalidItem, variables }
}

const clientFor = (...responses: unknown[]) => clientOf(posts, ...responses)

const links = defineCollection({
  name: 'links',
  titleField: 'title',
  fields: z.object({
    slug: field.string({ index: 'unique' }),
    title: field.string(),
    pinned: field.boolean(),
    note: field.string().optional(),
  }),
})

const written = (data: unknown, created?: boolean) => {
  const { liveData, ...item } = row('a', data)
  return {
    data: {
      item: {
        id: 'a',
        revision: 1,
        created,
        result: {
          ...item,
          draftData: liveData,
          orderKey: null,
          treePath: null,
          slugPath: null,
        },
      },
    },
  }
}

const referrer = (id: string, data: unknown) => {
  const { liveData, ...item } = row(id, data)
  return { item, data: liveData }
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

  it('reads the order key the server picks for the read, over the draft one', async () => {
    const { client } = clientFor({
      data: {
        collectionItemsList: [
          { ...row('a', { title: 'A' }), orderIndex: 'a2', orderKey: 'a1' },
        ],
      },
    })

    const page = await client.find({})

    expect(page.items[0]?.orderIndex).toBe('a1')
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

  it('skips items by offset', async () => {
    const { client, variables } = clientFor({
      data: { collectionItemsList: [] },
    })
    await client.find({ offset: 40, first: 20 })
    expect(variables()).toMatchObject({ offset: 40, after: null, first: 21 })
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

  it('sends through the source request in place of fetch', async () => {
    const request = vi.fn(async () => ({ collectionItemsCount: 2 }))
    const client = createCollectionClient(posts, {
      request: request as never,
    })
    expect(await client.count({ cap: 10 })).toBe(2)
    expect(request).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ collection: 'posts', cap: 10 }),
    )
  })

  it('carries an abort signal into the source request', async () => {
    const request = vi.fn(async () => ({ collectionItemsCount: 1 }))
    const { signal } = new AbortController()
    await createCollectionClient(
      posts,
      withSignal({ request: request as never }, signal),
    ).count({ cap: 10 })
    expect(request).toHaveBeenCalledWith(expect.anything(), expect.anything(), {
      signal,
    })
  })

  it('patches the fields it names, an own undefined removing one', async () => {
    const { client, variables } = clientOf(
      links,
      written({ slug: 'a', title: 'B', pinned: false }),
    )
    const item = await client.patch('a', { title: 'B', note: undefined }, 3)
    expect(variables()).toEqual({
      collection: 'links',
      id: 'a',
      data: { title: 'B' },
      fields: ['title', 'note'],
      revision: 3,
      read: true,
    })
    expect(item.data).toEqual({ slug: 'a', title: 'B', pinned: false })
  })

  it('refuses unknown patch fields before the first request', async () => {
    const { client, fetchFn } = clientOf(links)
    await expect(
      client.patch('a', { color: 'red' } as never),
    ).rejects.toBeInstanceOf(z.ZodError)
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('upserts the full input and names the fields it was given', async () => {
    const { client, variables } = clientOf(
      links,
      written({ slug: 'a', title: 'A', pinned: false }, false),
    )
    const { item, created } = await client.upsert('slug', {
      slug: 'a',
      title: 'A',
    })
    expect(variables()).toEqual({
      collection: 'links',
      key: 'slug',
      data: { slug: 'a', title: 'A', pinned: false },
      fields: ['slug', 'title'],
      read: true,
    })
    expect([item.id, created]).toEqual(['a', false])
  })

  it('resolves writes to receipts without reading the items back', async () => {
    const { client, variables } = clientWith(
      links,
      { receipts: true },
      { data: { item: { result: { rowId: 'a', revision: 2 } } } },
      { data: { item: { id: 'b', revision: 1, created: true, result: null } } },
    )
    const created = await client.create({ slug: 'a', title: 'A' })
    const upserted = await client.upsert('slug', { slug: 'b', title: 'B' })

    expect(created).toEqual({ id: 'a', revision: 2 })
    expect(upserted).toEqual({
      item: { id: 'b', revision: 1 },
      created: true,
    })
    expect([variables(0).read, variables(1).read]).toEqual([false, false])
    expectTypeOf(
      createCollectionClient(links, { request: vi.fn() }, { receipts: true })
        .create,
    ).returns.resolves.toEqualTypeOf<CollectionWriteReceipt>()
  })

  it('resolves a saved write to its receipt beside an error', async () => {
    const { client } = clientWith(
      links,
      { receipts: true },
      {
        data: { item: { id: 'b', revision: 1, created: true, result: null } },
        errors: [{ message: 'Audit log unavailable' }],
      },
    )

    await expect(
      client.upsert('slug', { slug: 'b', title: 'B' }),
    ).resolves.toEqual({ item: { id: 'b', revision: 1 }, created: true })
  })

  it('tells a saved write whose item the token may not read back', async () => {
    const forbidden = [
      {
        message: "You don't have permission to do that.",
        extensions: { code: 'FORBIDDEN' },
      },
    ]
    const { client } = clientOf(
      links,
      {
        data: {
          item: { result: { rowId: 'a', revision: 1, draftData: null } },
        },
        errors: forbidden,
      },
      {
        data: { item: { id: 'b', revision: 4, created: false, result: null } },
      },
      {
        data: { item: { id: 'c', revision: 1, created: true, result: null } },
        errors: forbidden,
      },
    )

    await expect(
      client.create({ slug: 'a', title: 'A' }),
    ).rejects.toMatchObject({
      name: 'WrittenItemUnreadableError',
      receipt: { id: 'a', revision: 1 },
      created: undefined,
    })
    const patched = client.upsert('slug', { slug: 'b', title: 'B' })
    await expect(patched).rejects.toBeInstanceOf(WrittenItemUnreadableError)
    await expect(patched).rejects.toMatchObject({
      receipt: { id: 'b', revision: 4 },
      created: false,
    })
    await expect(
      client.upsert('slug', { slug: 'c', title: 'C' }),
    ).rejects.toMatchObject({
      name: 'WrittenItemUnreadableError',
      receipt: { id: 'c', revision: 1 },
      created: true,
    })
  })

  it('imports upserts as data and fields entries, summing the counts of every request', async () => {
    const result = (count: number, created: number) => ({
      data: {
        importCollectionItems: {
          ids: Array.from({ length: count }, (_, index) => `id-${index}`),
          created,
          updated: count - created,
          unchanged: 0,
        },
      },
    })
    const { client, variables } = clientOf(
      links,
      result(10_000, 9_000),
      result(1, 1),
    )
    const inputs = Array.from({ length: 10_001 }, (_, index) => ({
      slug: `s-${index}`,
      title: 'T',
    }))
    const imported = await client.import(inputs, {
      upsert: 'slug',
      fields: ['title'],
    })
    expect(variables(1)).toEqual({
      collection: 'links',
      upsert: 'slug',
      items: [
        {
          data: { slug: 's-10000', title: 'T', pinned: false },
          fields: ['title'],
        },
      ],
    })
    expect({ ...imported, ids: imported.ids.length }).toEqual({
      ids: 10_001,
      created: 9_001,
      updated: 1_000,
      unchanged: 0,
    })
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
      expand: [
        { path: ['category'], fields: null, expand: [] },
        { path: ['related'], fields: null, expand: [] },
      ],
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

  it('expands dot paths in the same request, sending them as a tree of entries', async () => {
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
      expand: [
        {
          path: ['category'],
          fields: null,
          expand: [{ path: ['parent'], fields: null, expand: [] }],
        },
      ],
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
    expect(
      readCollections(articles, {
        expand: expandPaths(articles, ['category.parent']),
      }),
    ).toEqual([articles, categories])
    await expect(
      client.find({ expand: ['category.parent.parent.parent' as never] }),
    ).rejects.toThrow('more than 3 references deep')
    await expect(
      client.find({ expand: ['category.name' as never] }),
    ).rejects.toThrow('does not follow reference fields')
  })

  it('expands references nested in objects and union list entries, reading each item with the fields of every entry reaching it', async () => {
    const authors = defineCollection({
      name: 'authors',
      titleField: 'name',
      fields: z.object({
        name: field.string(),
        bio: field.string(),
        mentor: reference('authors'),
      }),
    })
    const pages = defineCollection({
      name: 'pages',
      titleField: 'title',
      fields: z.object({
        title: field.string(),
        hero: field.object({ author: reference(authors) }),
        sections: field.array(
          field.discriminatedUnion('kind', [
            z.object({ kind: z.literal('quote'), by: reference(authors) }),
            z.object({ kind: z.literal('text'), body: field.string() }),
          ]),
        ),
      }),
    })
    const [ada, bob] = [
      '01a12fcb-f7c1-7212-aa25-f4c047f8b9ee',
      '01a12fcb-f7e1-7582-8622-efa9d3fd6282',
    ]
    const { client, variables, onInvalidItem } = clientOf(pages, {
      data: {
        collectionItemsList: [
          {
            ...row('p', {
              title: 'Home',
              hero: { author: itemReference('authors', ada) },
              sections: [
                { kind: 'text', body: 'Hi' },
                { kind: 'quote', by: itemReference('authors', bob) },
              ],
            }),
            referencedItemsList: [
              row(ada, {
                name: 'Ada',
                mentor: itemReference('authors', bob),
              }),
              row(bob, { name: 'Bob', bio: 'Writes', mentor: null }),
            ],
          },
        ],
      },
    })

    const {
      items: [page],
    } = await client.find({
      expand: [
        { path: 'hero.author', fields: ['name'] },
        'hero.author.mentor',
        { path: 'sections.by', fields: ['bio'] },
      ],
    })

    expect(variables().expand).toEqual([
      {
        path: ['hero', 'author'],
        fields: ['mentor', 'name'],
        expand: [{ path: ['mentor'], fields: null, expand: [] }],
      },
      { path: ['sections', 'by'], fields: ['bio'], expand: [] },
    ])
    const author = page?.data.hero.author?.item
    expect(author?.data).toEqual({
      name: 'Ada',
      mentor: {
        ...itemReference('authors', bob),
        item: expect.objectContaining({
          data: { name: 'Bob', bio: 'Writes', mentor: null },
        }),
      },
    })
    expect(page?.data.sections[1]).toEqual({
      kind: 'quote',
      by: {
        ...itemReference('authors', bob),
        item: expect.objectContaining({
          data: { name: 'Bob', bio: 'Writes', mentor: null },
        }),
      },
    })
    expect(onInvalidItem).not.toHaveBeenCalled()
    expectTypeOf<keyof NonNullable<typeof author>['data']>().toEqualTypeOf<
      'name' | 'mentor'
    >()
  })

  it('reads where items sit in a tree and, with $ancestors, the items above them with the same fields', async () => {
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
    } = await client.find({
      expand: [{ path: 'topic', fields: ['name'] }, 'topic.$ancestors'],
    })

    expect(variables()).toMatchObject({
      expand: [{ path: ['topic'], fields: ['name'], expand: [] }],
      withExpand: true,
      withAncestors: false,
      withReferencedAncestors: true,
    })
    const item = article?.data.topic?.item
    expect(item?.tree).toEqual({
      ids: [root, leaf],
      slugPath: 'travel/islands',
    })
    expect(item?.ancestors.map(({ data }) => data)).toEqual([
      { name: 'Travel' },
    ])
    expect(article?.tree).toBeNull()
    expectTypeOf(item!.ancestors).toEqualTypeOf<
      CollectionItem<typeof topics, 'name'>[]
    >()
    const tree = clientOf(topics, {
      data: {
        collectionItemsList: [
          {
            ...topic(leaf, 'Islands', [root, leaf]),
            ancestorsList: [topic(root, 'Travel', [root])],
          },
        ],
      },
    })
    const {
      items: [islands],
    } = await tree.client.find({ fields: ['name'], expand: ['$ancestors'] })
    expect(tree.variables()).toMatchObject({
      fields: ['name'],
      withAncestors: true,
    })
    expect(islands?.ancestors.map(({ data }) => data)).toEqual([
      { name: 'Travel' },
    ])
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

  it('reads the items referencing each listed item per referencedBy entry, typed by their collection', async () => {
    const topics = defineCollection({
      name: 'topics',
      titleField: 'name',
      parentField: 'parent',
      fields: z.object({
        name: field.string(),
        parent: reference('topics', { index: true }),
      }),
    })
    const articles = defineCollection({
      name: 'articles',
      titleField: 'title',
      fields: z.object({
        title: field.string(),
        day: field.date({ index: true }),
        topic: reference(topics, { index: true }),
        note: reference(topics),
      }),
    })
    const { client, variables } = clientOf(topics, {
      data: {
        collectionItemsList: [
          {
            ...row('t', { name: 'Travel', parent: null }),
            referencedBy: [
              { referrers: [referrer('c', { name: 'Islands', parent: null })] },
              {
                referrers: [
                  referrer('a', { title: 'Hello' }),
                  referrer('b', { title: 3 }),
                ],
              },
            ],
          },
        ],
      },
    })

    const {
      items: [travel],
    } = await client.find({
      referencedBy: {
        latest: {
          collection: articles,
          field: 'topic',
          fields: ['title'],
          orderBy: 'day',
          direction: 'desc',
          first: 3,
          within: true,
        },
        children: { collection: topics, field: 'parent' },
      },
    })

    expect(variables()).toMatchObject({
      referencedBy: [
        {
          collection: 'topics',
          field: 'parent',
          within: false,
          sort: null,
          desc: false,
          first: null,
          fields: null,
        },
        {
          collection: 'articles',
          field: 'topic',
          within: true,
          sort: 'day',
          desc: true,
          first: 3,
          fields: ['title'],
        },
      ],
      withReferencedBy: true,
    })
    expect(travel?.referencedBy.latest.map(({ data }) => data)).toEqual([
      { title: 'Hello' },
    ])
    expect(travel?.referencedBy.children.map(({ id }) => id)).toEqual(['c'])
    expectTypeOf(travel!.referencedBy.latest).toEqualTypeOf<
      CollectionItem<typeof articles, 'title'>[]
    >()
    expectTypeOf(travel!.referencedBy.children).toEqualTypeOf<
      CollectionItem<typeof topics>[]
    >()
    expect(
      readCollections(topics, {
        referencedBy: { latest: { collection: articles, field: 'topic' } },
      }),
    ).toEqual([topics, articles])

    expectTypeOf<
      ReferrerFieldKey<typeof articles, typeof topics>
    >().toEqualTypeOf<'topic'>()
    await expect(
      client.find({
        referencedBy: { x: { collection: articles, field: 'day' as never } },
      }),
    ).rejects.toThrow('does not reference collection "topics"')
    const named = clientWith(
      topics,
      { collections: { articles, topics } },
      { data: { collectionItemsList: [] } },
    )
    await named.client.find({
      referencedBy: { latest: { collection: 'articles', field: 'topic' } },
    } as never)
    expect(named.variables()).toMatchObject({
      referencedBy: [{ collection: 'articles', field: 'topic' }],
    })
    await expect(
      client.find({
        referencedBy: { x: { collection: 'articles', field: 'topic' } },
      } as never),
    ).rejects.toThrow('collection "articles" is not registered')
    const notes = defineCollection({
      name: 'notes',
      titleField: 'title',
      fields: z.object({
        title: field.string(),
        related: reference('notes', { index: true }),
      }),
    })
    await expect(
      clientOf(notes).client.find({
        referencedBy: {
          // @ts-expect-error only trees read items within
          x: { collection: notes, field: 'related', within: true },
        },
      }),
    ).rejects.toThrow('collection "notes" is no tree')
  })
})
