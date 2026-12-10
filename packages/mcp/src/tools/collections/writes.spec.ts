import type { StandardSchemaWithJSON } from '@modelcontextprotocol/server'

import { reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'
import { beforeEach, describe, expect, it } from 'vitest'
import * as z from 'zod'

import { projectCollectionRegistry } from '#registry/collections.js'
import {
  callTool,
  recordingClient,
  refused,
} from '#tools/__fixtures__/tool-harness.js'

import { collectionContext, itemState } from './__fixtures__/items.js'
import { createCollectionItems } from './create.js'
import { deleteCollectionItem } from './delete.js'
import { type ItemTool, registerItemTool } from './item-tool.js'
import { moveCollectionItem } from './move.js'
import { patchCollectionItem } from './patch.js'
import { purgeCollectionItems } from './purge.js'
import { publishCollectionItem, unpublishCollectionItem } from './queue.js'
import { restoreCollectionItem } from './restore.js'

const topics = defineCollection({
  name: 'topics',
  titleField: 'title',
  publishable: true,
  sortable: true,
  parentField: 'parent',
  fields: z.object({
    title: field.string(),
    parent: reference('topics', { index: true, onDelete: 'remove' }),
  }),
})

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  defaultValues: () => ({ featured: true }),
  fields: z.object({
    title: field.string(),
    slug: field.string({ index: 'unique' }),
    summary: field.string().optional(),
    featured: field.boolean(),
    topic: reference(topics, { index: true, onDelete: 'remove' }),
  }),
})

const registry = { topics, posts }

const TOPIC = '01920000-0000-7000-8000-000000000001'
const OTHER = '01920000-0000-7000-8000-000000000002'
const ITEM = '01920000-0000-7000-8000-000000000003'

const state = (rowId: string, overrides: object = {}) =>
  itemState({
    rowId,
    orderIndex: 'a1',
    draftData: { title: rowId, parent: null },
    collection: { name: 'topics' },
    ...overrides,
  })

const found = (...rowIds: string[]) => ({
  data: {
    collectionItemsBatch: [{ items: rowIds.map((rowId) => ({ rowId })) }],
  },
})

let client = recordingClient()

beforeEach(() => {
  client = recordingClient()
})

const context = collectionContext(registry, () => client)

const run =
  <Input extends StandardSchemaWithJSON, Output extends StandardSchemaWithJSON>(
    tool: ItemTool<Input, Output>,
  ) =>
  (args: Record<string, unknown>) =>
    callTool((server) => registerItemTool(server, context(), tool), args)

const create = run(createCollectionItems)
const patch = run(patchCollectionItem)
const remove = run(deleteCollectionItem)
const restore = run(restoreCollectionItem)
const purge = run(purgeCollectionItems)
const move = run(moveCollectionItem)

describe('create_collection_items', () => {
  it('writes item ids as references, fills defaults and clears nulls', async () => {
    client.queue(found(TOPIC), {
      data: {
        importCollectionItems: {
          ids: ['p1', 'p2'],
          created: 2,
          updated: 0,
          unchanged: 0,
        },
      },
    })
    const result = await create({
      collection: 'posts',
      items: [
        { title: 'A', slug: 'a', topic: TOPIC },
        { title: 'B', slug: 'b', summary: null, featured: false },
      ],
    })
    expect(client.sent[0]?.variables).toEqual({
      queries: [
        { collection: 'topics', filter: { $id: { in: [TOPIC] } }, first: 1 },
      ],
    })
    expect(client.sent[1]?.variables).toEqual({
      collection: 'posts',
      upsert: null,
      items: [
        {
          title: 'A',
          slug: 'a',
          featured: true,
          topic: { $item: true, collection: 'topics', id: TOPIC },
        },
        { title: 'B', slug: 'b', featured: false, topic: null },
      ],
    })
    expect(result.structuredContent).toEqual({
      ids: ['p1', 'p2'],
      created: 2,
      updated: 0,
      unchanged: 0,
      note: 'Live now: this collection has no publish flow.',
    })
  })

  it('names every problem of every item before anything is written', async () => {
    client.respondWith(found())
    const result = await create({
      collection: 'posts',
      items: [
        { title: 'A', topic: TOPIC, color: 'red' },
        { title: 'B', slug: 'b', color: 'red' },
        { title: 'C', slug: 'c', 'topic.id': TOPIC },
        { slug: 'd' },
      ],
    })
    const text = result.content[0]?.text
    expect(text).toContain('6 problem(s)')
    expect(text).toContain(
      `items[0]: "topic": no item "${TOPIC}" in collection "topics"`,
    )
    expect(text).toContain('items[0]: "color" is not a field of collection')
    expect(text).toContain('items[0]: "slug": Invalid input')
    expect(text).toContain('items[1]: "color" is not a field of collection')
    expect(text).toContain('items[2]: "topic.id" is a path')
    expect(text).toContain('items[3]: "title": Invalid input')
    expect(client.operationNames()).toEqual(['McpResolveCollectionItems'])
  })

  it('upserts on a unique key without defaults, naming the fields to replace', async () => {
    client.respondWith({
      data: {
        importCollectionItems: {
          ids: ['p1'],
          created: 0,
          updated: 1,
          unchanged: 0,
        },
      },
    })
    await create({
      collection: 'posts',
      upsertKey: 'slug',
      items: [{ title: 'A', slug: 'a', featured: false, summary: null }],
    })
    expect(client.sent[0]?.variables).toMatchObject({
      upsert: 'slug',
      items: [
        {
          data: { title: 'A', slug: 'a', featured: false },
          fields: ['title', 'slug', 'featured', 'summary'],
        },
      ],
    })
    const keyless = await create({
      collection: 'posts',
      upsertKey: 'title',
      items: [{ title: 'A', slug: 'a', featured: false }],
    })
    expect(keyless.content[0]?.text).toBe(
      '"title" is not a unique key of collection "posts"; its unique keys are "slug".',
    )
  })

  it('names a repeated upsert key beside the field problems', async () => {
    const result = await create({
      collection: 'posts',
      upsertKey: 'slug',
      items: [
        { title: 'A', slug: 'a', featured: false },
        { slug: 'a', featured: false },
      ],
    })
    const text = result.content[0]?.text
    expect(text).toContain('items[1]: "title": Invalid input')
    expect(text).toContain('items[1]: "slug": Repeats the key of items[0]')
    expect(client.sent).toEqual([])
  })

  it('names a unique value two new items share', async () => {
    const result = await create({
      collection: 'posts',
      items: [
        { title: 'A', slug: 'a', featured: false },
        { title: 'B', slug: 'a', featured: false },
      ],
    })
    expect(result.content[0]?.text).toBe(
      'Nothing was changed. 1 problem(s):\n  items[1]: "slug": Repeats the value of items[0]',
    )
    expect(client.sent).toEqual([])
  })

  it('names a slug path two new siblings share', async () => {
    const tags = defineCollection({
      name: 'tags',
      titleField: 'slug',
      parentField: 'parent',
      slugField: 'slug',
      fields: z.object({
        slug: field.string(),
        parent: reference('tags', { index: true, onDelete: 'remove' }),
      }),
    })
    const result = await callTool(
      (server) =>
        registerItemTool(
          server,
          collectionContext({ tags }, () => client)(),
          createCollectionItems,
        ),
      {
        collection: 'tags',
        items: [
          { slug: 'a', parent: null },
          { slug: 'b', parent: null },
          { slug: 'a', parent: null },
        ],
      },
    )
    expect(result.content[0]?.text).toBe(
      'Nothing was changed. 1 problem(s):\n  items[2]: "slug": Repeats the slug path of items[0]',
    )
    expect(client.sent).toEqual([])
  })

  it('points refused fields at their item and names the holder of a taken value', async () => {
    client.queue(
      refused('INVALID_INPUT', {
        fieldErrors: [{ path: '1.slug', message: 'Repeats item 0.' }],
      }),
      refused('COLLECTION_VALUE_TAKEN', {
        detail: [
          {
            itemId: 'new',
            field: 'slug',
            value: 'a',
            ref: false,
            holderId: 'p9',
            holderTitle: 'Old A',
          },
        ],
      }),
    )
    const items = [{ title: 'A', slug: 'a', featured: false }]
    expect(
      (await create({ collection: 'posts', items })).content[0]?.text,
    ).toBe(
      'Nothing was changed. 1 problem(s):\n  items[1]: "slug": Repeats item 0.',
    )
    expect(
      (await create({ collection: 'posts', items })).content[0]?.text,
    ).toBe(
      'Refused (COLLECTION_VALUE_TAKEN). Pass `upsertKey` to update the item holding a value instead, or write another value.\n  items[0]: "slug" "a" is held by item p9 ("Old A")',
    )
  })
})

describe('patch_collection_item', () => {
  it('removes a field on null, keeps null where the field takes it and names the current revision', async () => {
    client.queue(
      refused('COLLECTION_ITEM_CONFLICT', { detail: { revision: 7 } }),
    )
    const result = await patch({
      collection: 'posts',
      id: ITEM,
      revision: 2,
      patch: { summary: null, topic: null },
    })
    expect(client.sent[0]?.variables).toEqual({
      collection: 'posts',
      id: ITEM,
      data: { topic: null },
      fields: ['summary', 'topic'],
      revision: 2,
      read: true,
    })
    expect(result.content[0]?.text).toBe(
      'Refused (COLLECTION_ITEM_CONFLICT). Read it again with get_collection_item, or leave out `revision`.\n  the item is at revision 7 now',
    )
  })

  it('refuses removing a required field beside a path, before the write', async () => {
    const result = await patch({
      collection: 'posts',
      id: ITEM,
      patch: { title: null, 'topic.id': TOPIC },
    })
    expect(result.content[0]?.text).toBe(
      'Nothing was changed. 2 problem(s):\n  "topic.id" is a path; items take whole top-level fields, so write all of "topic"\n  "title" is required; null would remove it',
    )
    expect(client.sent).toEqual([])
  })

  it('names the item whose new parent sits below it', async () => {
    client.queue(
      refused('COLLECTION_PARENT_INVALID', {
        detail: { field: 'topic', reason: 'cycle', ids: [ITEM] },
      }),
    )
    const result = await patch({
      collection: 'posts',
      id: ITEM,
      patch: { summary: 'S' },
    })
    expect(result.content[0]?.text).toContain(
      `\n  "topic" of item ${ITEM}: the parent sits below the item itself`,
    )
  })

  it('names a trashed item without a batch position', async () => {
    client.queue(
      refused('COLLECTION_ITEM_DELETED', {
        detail: [{ itemId: ITEM, title: 'T', index: 0 }],
      }),
    )
    const result = await patch({
      collection: 'posts',
      id: ITEM,
      patch: { summary: 'S' },
    })
    expect(result.content[0]?.text).toContain(
      `\n  item ${ITEM} ("T") is in the trash`,
    )
  })

  it('says the patch was saved when the stored item no longer fits the schema', async () => {
    client.queue({
      data: {
        item: { result: state(ITEM, { draftData: { title: 3, slug: 'a' } }) },
      },
    })
    const result = await patch({
      collection: 'posts',
      id: ITEM,
      patch: { summary: 'S' },
    })
    expect(result.content[0]?.text).toContain(
      `Saved, but item ${ITEM} no longer fits collection "posts"`,
    )
  })
})

describe('delete_collection_item', () => {
  it('reports the subtree and the references it drops without confirm', async () => {
    client.queue(
      { data: { collectionItem: state(TOPIC, { liveData: {} }) } },
      { data: { collectionItemsCount: 4 } },
      { data: { collectionItemUsages: { totalCount: 2 } } },
    )
    const result = await remove({ collection: 'topics', id: TOPIC })
    expect(client.sent[1]?.variables).toMatchObject({
      filter: { $within: TOPIC },
    })
    expect(client.sent[2]?.variables).toMatchObject({ itemIds: [TOPIC] })
    expect(result.structuredContent).toEqual({
      confirmed: false,
      id: TOPIC,
      revision: 3,
      staysLive: true,
      wouldDelete: 4,
      removesReferencesIn: [{ collection: 'posts', field: 'topic' }],
      usedBy: 2,
      hint: expect.stringContaining('"confirm": true'),
    })
  })

  it('deletes at the revision it read once confirmed', async () => {
    client.queue(
      { data: { collectionItem: state(TOPIC) } },
      {
        data: {
          deleteCollectionItem: { result: { revision: 4 } },
        },
      },
    )
    const result = await remove({
      collection: 'topics',
      id: TOPIC,
      confirm: true,
    })
    expect(client.sent[1]?.variables).toEqual({ id: TOPIC, revision: 3 })
    expect(result.structuredContent).toMatchObject({
      confirmed: true,
      revision: 4,
      note: 'In the trash.',
    })
  })
})

describe('restore_collection_item', () => {
  it('restores to the top level and suggests new data for a taken value', async () => {
    client.queue(
      {
        data: {
          collectionItem: state(TOPIC, { deletedAt: '2026-10-03T00:00:00Z' }),
        },
      },
      refused('COLLECTION_VALUE_TAKEN'),
    )
    const result = await restore({
      collection: 'topics',
      id: TOPIC,
      parent: null,
    })
    expect(client.sent[1]?.variables).toEqual({
      id: TOPIC,
      revision: 3,
      data: null,
      toRoot: true,
    })
    expect(result.content[0]?.text).toContain(
      'Pass `data` with other values for the taken fields.',
    )
  })
})

describe('purge_collection_items', () => {
  const TRASHED = { deletedAt: '2026-10-03T00:00:00Z' }
  const trash = (
    ...nodes: { rowId: string; publishedAt: string | null }[]
  ) => ({
    data: {
      trash: { nodes, pageInfo: { hasNextPage: false, endCursor: null } },
    },
  })

  it('reports what an item would take with it without confirm', async () => {
    client.queue(
      { data: { collectionItem: state(TOPIC, TRASHED) } },
      { data: { collectionItemUsages: { totalCount: 2 } } },
    )
    const result = await purge({ collection: 'topics', id: TOPIC })
    expect(result.structuredContent).toEqual({
      confirmed: false,
      id: TOPIC,
      staysLive: 0,
      wouldDelete: 1,
      usedBy: 2,
      hint: expect.stringContaining('"confirm": true'),
    })
    expect(client.sent).toHaveLength(2)
  })

  it('deletes a trashed item for good at the revision it read', async () => {
    client.queue(
      { data: { collectionItem: state(TOPIC, TRASHED) } },
      { data: { purgeCollectionItem: { result: { rowId: TOPIC } } } },
    )
    const result = await purge({
      collection: 'topics',
      id: TOPIC,
      confirm: true,
    })
    expect(client.sent[1]?.variables).toEqual({ id: TOPIC, revision: 3 })
    expect(result.structuredContent).toEqual({
      confirmed: true,
      id: TOPIC,
      staysLive: 0,
      deleted: 1,
    })
  })

  it.each([
    ['is not in the trash', {}, 'delete_collection_item'],
    [
      'is still live',
      { ...TRASHED, publishedAt: '2026-09-01T00:00:00Z' },
      'still live',
    ],
  ])('refuses an item that %s', async (_case, overrides, text) => {
    client.queue({ data: { collectionItem: state(TOPIC, overrides) } })
    const result = await purge({
      collection: 'topics',
      id: TOPIC,
      confirm: true,
    })
    expect(result.isError).toBe(true)
    expect(result.content[0]?.text).toContain(text)
    expect(client.sent).toHaveLength(1)
  })

  it('counts the trash it would empty, leaving out live items', async () => {
    client.queue(
      trash(
        { rowId: TOPIC, publishedAt: null },
        { rowId: OTHER, publishedAt: '2026-09-01T00:00:00Z' },
        { rowId: ITEM, publishedAt: null },
      ),
      { data: { collectionItemUsages: { totalCount: 4 } } },
    )
    const result = await purge({ collection: 'topics' })
    expect(client.sent[1]?.variables).toEqual({ itemIds: [TOPIC, ITEM] })
    expect(result.structuredContent).toMatchObject({
      confirmed: false,
      id: null,
      staysLive: 1,
      wouldDelete: 2,
      usedBy: 4,
    })
  })

  it('empties the trash of the collection once confirmed', async () => {
    client.queue(
      { data: { emptyCollectionTrash: { result: 2 } } },
      trash({ rowId: OTHER, publishedAt: '2026-09-01T00:00:00Z' }),
    )
    const result = await purge({ collection: 'topics', confirm: true })
    expect(client.sent[0]?.variables).toEqual({ collection: 'topics' })
    expect(result.structuredContent).toEqual({
      confirmed: true,
      id: null,
      staysLive: 1,
      deleted: 2,
    })
  })

  it('refuses a revision without an item', async () => {
    const result = await purge({ collection: 'topics', revision: 3 })
    expect(result.isError).toBe(true)
    expect(client.sent).toHaveLength(0)
  })
})

describe('move_collection_item', () => {
  it.each([
    {
      args: { after: OTHER },
      direction: 'asc',
      after: OTHER,
      neighbour: 'a3',
      key: 'a2',
    },
    {
      args: { before: OTHER },
      direction: 'desc',
      after: OTHER,
      neighbour: 'a0',
      key: 'a0V',
    },
    {
      args: { position: 'first' },
      direction: 'asc',
      after: null,
      neighbour: 'a0',
      key: 'Zz',
    },
    {
      args: { position: 'last' },
      direction: 'desc',
      after: null,
      neighbour: 'a5',
      key: 'a6',
    },
  ])(
    'orders the item $args among its siblings',
    async ({ args, direction, after, neighbour, key }) => {
      const anchor = 'after' in args || 'before' in args
      client.queue(
        { data: { collectionItem: state(TOPIC) } },
        ...(anchor ? [{ data: { collectionItem: state(OTHER) } }] : []),
        {
          data: {
            collectionItemsList: [
              { ...state(TOPIC), orderKey: 'a1' },
              { ...state(ITEM), orderKey: neighbour },
            ],
          },
        },
        {
          data: {
            moveCollectionItem: { result: { rowId: TOPIC, orderIndex: key } },
          },
        },
      )
      await move({ collection: 'topics', id: TOPIC, ...args })
      const list = client.sent.at(-2)?.variables
      expect(list).toMatchObject({
        filter: { parent: null },
        sort: '$order',
        desc: direction === 'desc',
        after,
      })
      expect(client.lastCall().variables).toEqual({
        id: TOPIC,
        orderIndex: key,
      })
    },
  )

  it('moves an item to the branch of the sibling it is placed after', async () => {
    client.queue(
      { data: { collectionItem: state(TOPIC) } },
      {
        data: {
          collectionItem: state(OTHER, {
            draftData: {
              title: 'Other',
              parent: { $item: true, collection: 'topics', id: ITEM },
            },
          }),
        },
      },
      {
        data: { item: { result: state(TOPIC, { draftData: { title: 'T' } }) } },
      },
      { data: { collectionItemsList: [] } },
      { data: { moveCollectionItem: { result: { rowId: TOPIC } } } },
    )
    await move({ collection: 'topics', id: TOPIC, after: OTHER })
    expect(client.sent[2]?.variables).toMatchObject({
      id: TOPIC,
      data: { parent: { $item: true, collection: 'topics', id: ITEM } },
      fields: ['parent'],
    })
    expect(client.sent[3]?.variables).toMatchObject({
      filter: { parent: ITEM },
      after: OTHER,
    })
  })

  it('moves an item to the top level, last, with a null parent', async () => {
    client.queue(
      {
        data: {
          collectionItem: state(TOPIC, {
            draftData: {
              title: 'T',
              parent: { $item: true, collection: 'topics', id: ITEM },
            },
          }),
        },
      },
      { data: { item: { result: state(TOPIC) } } },
      { data: { collectionItemsList: [{ ...state(OTHER), orderKey: 'a4' }] } },
      {
        data: {
          moveCollectionItem: { result: { rowId: TOPIC, orderIndex: 'a5V' } },
        },
      },
    )
    const result = await move({ collection: 'topics', id: TOPIC, parent: null })
    expect(client.sent[1]?.variables).toMatchObject({
      data: { parent: null },
      fields: ['parent'],
    })
    expect(client.sent[2]?.variables).toMatchObject({
      filter: { parent: null },
      desc: true,
    })
    expect(client.lastCall().variables).toEqual({ id: TOPIC, orderIndex: 'a5' })
    expect(result.structuredContent).toEqual({
      id: TOPIC,
      parent: null,
      note: expect.any(String),
    })
  })

  it('refuses a place in a collection that keeps no order', async () => {
    const result = await callTool(
      (server) =>
        registerItemTool(
          server,
          {
            ...context(),
            collections: projectCollectionRegistry({
              topics: defineCollection({
                name: 'topics',
                titleField: 'title',
                parentField: 'parent',
                fields: topics.fields,
              }),
            }),
          },
          moveCollectionItem,
        ),
      { collection: 'topics', id: TOPIC, position: 'first' },
    )
    expect(result.content[0]?.text).toContain(
      'is not sortable; pass only `parent`.',
    )
  })
})

describe('publish and unpublish', () => {
  it.each([
    {
      tool: publishCollectionItem,
      result: { queueCollectionItemPublish: { result: { rowId: 'op' } } },
      note: 'Queued.',
    },
    {
      tool: unpublishCollectionItem,
      result: { queueCollectionItemUnpublish: null },
      note: 'Nothing was queued: the item is not live.',
    },
  ])('$tool.name queues only', async ({ tool, result, note }) => {
    client.queue({ data: { collectionItem: state(TOPIC) } }, { data: result })
    const outcome = await callTool(
      (server) => registerItemTool(server, context(), tool),
      { collection: 'topics', id: TOPIC },
    )
    expect(outcome.structuredContent?.['note']).toContain(note)
  })
})
