import { GraphQLRequestError } from '@rblocks/core/cms'
import { defineCollection, field } from '@rblocks/core/schema'
import { beforeEach, describe, expect, it } from 'vitest'
import * as z from 'zod'

import { STAMPS } from '#tools/__fixtures__/stamps.js'
import { callTool, recordingClient } from '#tools/__fixtures__/tool-harness.js'

import { collectionContext, itemState } from './__fixtures__/items.js'
import { registerFindCollectionItemsTool } from './find.js'
import { registerGetCollectionItemTool } from './get.js'

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  publishable: true,
  fields: z.object({
    title: field.string(),
    slug: field.string({ index: 'unique' }),
  }),
})

const registry = { posts }

const row = (rowId: string, draftData: unknown) => ({
  rowId,
  revision: 2,
  status: 'changed',
  orderIndex: null,
  publishedAt: null,
  draftData,
  ...STAMPS,
})

const state = (overrides: object = {}) =>
  itemState({
    rowId: 'a',
    draftData: { title: 'A', slug: 'a' },
    collection: { name: 'posts' },
    ...overrides,
  })

let client = recordingClient()

beforeEach(() => {
  client = recordingClient()
})

const context = collectionContext(registry, () => client)

const find = (args: Record<string, unknown>) =>
  callTool((server) => registerFindCollectionItemsTool(server, context()), {
    collection: 'posts',
    ...args,
  })

const get = (args: Record<string, unknown>) =>
  callTool((server) => registerGetCollectionItemTool(server, context()), {
    collection: 'posts',
    id: 'a',
    ...args,
  })

describe('find_collection_items', () => {
  it('passes the query on, counts when asked and reports items that no longer fit', async () => {
    client.queue(
      {
        data: {
          collectionItemsList: [
            row('a', { title: 'A', slug: 'a' }),
            row('b', { title: 3 }),
          ],
        },
      },
      { data: { collectionItemsCount: 2 } },
    )
    const result = await find({
      where: { slug: { in: ['a', 'b'] } },
      orderBy: 'slug',
      count: true,
      limit: 10,
    })
    expect(client.sent[0]?.variables).toMatchObject({
      collection: 'posts',
      published: false,
      filter: { slug: { in: ['a', 'b'] } },
      sort: 'slug',
      first: 11,
    })
    expect(result.structuredContent).toMatchObject({
      items: [{ id: 'a', revision: 2, data: { title: 'A', slug: 'a' } }],
      invalid: [{ id: 'b', issues: expect.stringContaining('title') }],
      nextCursor: null,
      total: 2,
    })
  })

  it('refuses unknown fields and expand paths before any request', async () => {
    const unknown = await find({ fields: ['color'] })
    expect(unknown.content[0]?.text).toContain('has no field "color"')
    const expanded = await find({ expand: ['title'] })
    expect(expanded.isError).toBe(true)
    expect(client.sent).toEqual([])
  })

  it('names the condition the backend refused and where the keys are listed', async () => {
    client.respondWith({
      data: undefined,
      error: new GraphQLRequestError('refused', 200, [
        {
          message: 'This query does not fit.',
          code: 'CONTENT_REQUEST_INVALID',
          reason: 'Field title is not indexed',
        },
      ]),
    })
    const result = await find({ where: { title: 'A' } })
    expect(result.content[0]?.text).toBe(
      'This query does not fit. (Field title is not indexed) describe_collections lists the `indexed`, `systemKeys` and `sortKeys` of each collection.',
    )
  })

  it('lists the trash as stored and takes no query with it', async () => {
    client.respondWith({
      data: {
        deletedCollectionItems: {
          nodes: [state({ deletedAt: '2026-10-03T00:00:00Z' })],
          pageInfo: { hasNextPage: false, endCursor: null },
        },
      },
    })
    const trash = await find({ deleted: true, fields: ['title'] })
    expect(trash.structuredContent).toMatchObject({
      items: [
        { id: 'a', data: { title: 'A' }, deletedAt: '2026-10-03T00:00:00Z' },
      ],
    })
    const mixed = await find({ deleted: true, where: { slug: 'a' } })
    expect(mixed.content[0]?.text).toContain('leave out `where`')
  })
})

describe('get_collection_item', () => {
  it('reads the item through the collection query', async () => {
    client.respondWith({
      data: { collectionItemsList: [row('a', { title: 'A', slug: 'a' })] },
    })
    const result = await get({})
    expect(client.sent[0]?.variables).toMatchObject({
      filter: { $id: 'a' },
    })
    expect(result.structuredContent).toMatchObject({
      item: { id: 'a', data: { title: 'A', slug: 'a' } },
    })
  })

  it.each([
    {
      stored: state({ deletedAt: '2026-10-03T00:00:00Z' }),
      found: { deletedAt: '2026-10-03T00:00:00Z' },
    },
    {
      stored: state({ draftData: { title: 3 } }),
      found: { data: { title: 3 }, issues: expect.stringContaining('title') },
    },
  ])('falls back to the stored item', async ({ stored, found }) => {
    client.queue(
      {
        data: {
          collectionItemsList: found.issues ? [row('a', stored.draftData)] : [],
        },
      },
      { data: { collectionItem: stored } },
    )
    expect((await get({})).structuredContent).toMatchObject({
      item: { id: 'a', revision: 3, ...found },
    })
  })

  it.each([
    { args: { live: true }, stored: state(), text: 'is not live' },
    {
      args: {},
      stored: state({ collection: { name: 'pages' } }),
      text: 'No item a in collection "posts"',
    },
  ])('refuses $text', async ({ args, stored, text }) => {
    client.queue(
      { data: { collectionItemsList: [] } },
      { data: { collectionItem: stored } },
    )
    expect((await get(args)).content[0]?.text).toContain(text)
  })
})
