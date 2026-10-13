import type { PoolClient } from 'pg'

import { itemReference, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'
import { describe, expect, test } from 'vitest'
import * as z from 'zod'

import {
  create,
  flat,
  publish,
  topic,
  topics,
} from '../helpers/collection-trees.js'
import {
  countItems,
  listItems,
  readAsSite,
  rejectionOf,
  updateItem,
} from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import { withPublisher } from '../helpers/publish.js'

const posts = defineCollection({
  name: 'tree-posts',
  titleField: 'title',
  publicRead: true,
  fields: z.object({
    title: field.string(),
    day: field.date({ index: true }),
    topic: reference(topics, { index: true }),
    tags: reference(topics, { index: true, multiple: true }),
  }),
})

async function begin(client: PoolClient) {
  await syncIndexSpec(client, { collections: [topics, posts] })
}

const names = (rows: { data: Record<string, unknown> }[]) =>
  rows.map((row) => row.data['name'] ?? row.data['title'])

const list = async (
  client: PoolClient,
  options: Parameters<typeof listItems>[2] = {},
  collection = 'path-topics',
) => names(await listItems(client, collection, options))

async function travelTree(client: PoolClient) {
  const travel = await create(client, topic('Travel'), 'a0')
  const islands = await create(client, topic('Islands', travel.id), 'a0')
  const beaches = await create(client, topic('Beaches', islands.id))
  const coasts = await create(client, topic('Coasts', travel.id), 'a1')
  const news = await create(client, topic('News'), 'a0V')
  return { travel, islands, beaches, coasts, news }
}

describe('tree reads', () => {
  test('lists a tree depth-first by default, page by page and descending', () =>
    withPublisher(async (client) => {
      await begin(client)
      const { islands } = await travelTree(client)
      const all = ['Travel', 'Islands', 'Beaches', 'Coasts', 'News']
      expect(await list(client)).toEqual(all)
      expect(await list(client, { sort: '$tree', first: 2 })).toEqual(
        all.slice(0, 2),
      )
      expect(
        await list(client, { sort: '$tree', after: islands.id, first: 2 }),
      ).toEqual(all.slice(2, 4))
      expect(await list(client, { sort: '$tree', desc: true })).toEqual(
        all.toReversed(),
      )
    }))

  test('lists the live tree, with an item published without its parent as a root', () =>
    withPublisher(async (client) => {
      await begin(client)
      const { islands, beaches, news } = await travelTree(client)
      await publish(client, [islands.id, beaches.id, news.id])
      expect(await list(client, { published: true })).toEqual([
        'Islands',
        'Beaches',
        'News',
      ])
    }))

  test('keeps an item and the items below it, and not a sibling whose order key extends its own', () =>
    withPublisher(async (client) => {
      await begin(client)
      const { travel, islands } = await travelTree(client)
      const filter = { $within: travel.id }
      expect(await list(client, { filter })).toEqual([
        'Travel',
        'Islands',
        'Beaches',
        'Coasts',
      ])
      expect(await countItems(client, 'path-topics', filter)).toBe(4)
      expect(await list(client, { filter: { $within: islands.id } })).toEqual([
        'Islands',
        'Beaches',
      ])
    }))

  test('leaves out an item and the items below it with $notWithin', () =>
    withPublisher(async (client) => {
      await begin(client)
      const { islands } = await travelTree(client)
      expect(
        await list(client, { filter: { $notWithin: islands.id } }),
      ).toEqual(['Travel', 'Coasts', 'News'])
      expect(
        await list(client, {
          filter: { $notWithin: '00000000-0000-0000-0000-000000000000' },
        }),
      ).toEqual(['Travel', 'Islands', 'Beaches', 'Coasts', 'News'])
    }))

  test('reads the live subtree while a move stays a draft', () =>
    withPublisher(async (client) => {
      await begin(client)
      const { travel, islands, news } = await travelTree(client)
      await publish(client)
      await updateItem(client, islands.id, topic('Islands', news.id))
      const within = (published: boolean) =>
        list(client, { published, filter: { $within: travel.id } })
      expect(await within(false)).toEqual(['Travel', 'Coasts'])
      expect(await within(true)).toEqual([
        'Travel',
        'Islands',
        'Beaches',
        'Coasts',
      ])
    }))

  test('keeps items that reference an item of a subtree, by single and multiple references, in any sort', () =>
    withPublisher(async (client) => {
      await begin(client)
      const { travel, beaches, news } = await travelTree(client)
      const post = (title: string, day: string, topicId: string) =>
        create(
          client,
          {
            title,
            day,
            topic: itemReference('path-topics', topicId),
            tags: [itemReference('path-topics', topicId)],
          },
          null,
          'tree-posts',
        )
      await post('Sand', '2026-03-01', beaches.id)
      await post('Press', '2026-02-01', news.id)
      await post('Hotels', '2026-01-01', travel.id)
      for (const key of ['topic', 'tags']) {
        const filter = { [key]: { within: travel.id } }
        // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop
        expect(
          await list(client, { filter, sort: 'day' }, 'tree-posts'),
        ).toEqual(['Hotels', 'Sand'])
        // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop
        expect(await countItems(client, 'tree-posts', filter)).toBe(2)
      }
    }))

  test('keeps the items below any of several items, also through references and on the sort field', () =>
    withPublisher(async (client) => {
      await begin(client)
      const { travel, islands, beaches, news } = await travelTree(client)
      const anchors = [islands.id, news.id]
      expect(await list(client, { filter: { $within: anchors } })).toEqual([
        'Islands',
        'Beaches',
        'News',
      ])
      expect(await list(client, { filter: { $notWithin: anchors } })).toEqual([
        'Travel',
        'Coasts',
      ])
      const post = (title: string, day: string, topicId: string) =>
        create(
          client,
          {
            title,
            day,
            topic: itemReference('path-topics', topicId),
            tags: [],
          },
          null,
          'tree-posts',
        )
      await post('Sand', '2026-03-01', beaches.id)
      await post('Press', '2026-02-01', news.id)
      await post('Hotels', '2026-01-01', travel.id)
      expect(
        await list(
          client,
          { filter: { topic: { within: [beaches.id, news.id] } }, sort: 'day' },
          'tree-posts',
        ),
      ).toEqual(['Press', 'Sand'])
      expect(
        (
          await list(
            client,
            { filter: { topic: { within: travel.id } }, sort: 'topic' },
            'tree-posts',
          )
        ).toSorted(),
      ).toEqual(['Hotels', 'Sand'])
    }))

  test('rejects within for a tree the session may not read', () =>
    withPublisher(async (client) => {
      await begin(client)
      const { travel } = await travelTree(client)
      await readAsSite(client)
      const error = await rejectionOf(
        listItems(client, 'tree-posts', {
          published: true,
          filter: { topic: { within: travel.id } },
        }),
      )
      expect(error.code).toBe('42501')
    }))

  test('finds items by slug path', () =>
    withPublisher(async (client) => {
      await begin(client)
      await travelTree(client)
      expect(
        await list(client, { filter: { $slugPath: 'travel/islands' } }),
      ).toEqual(['Islands'])
      expect(
        await list(client, {
          filter: { $slugPath: { in: ['news', 'travel/coasts', 'islands'] } },
        }),
      ).toEqual(['Coasts', 'News'])
    }))

  test('finds items by slug paths longer than an indexed text value', () =>
    withPublisher(async (client) => {
      await begin(client)
      const parent = await create(client, {
        ...topic('Long'),
        slug: 'l'.repeat(300),
      })
      await create(client, {
        ...topic('Longer', parent.id),
        slug: 'm'.repeat(300),
      })
      expect(
        await list(client, {
          filter: { $slugPath: `${'l'.repeat(300)}/${'m'.repeat(300)}` },
        }),
      ).toEqual(['Longer'])
    }))

  test.each([
    ['tree order', { sort: '$tree' }],
    [
      'subtrees',
      { filter: { $within: '00000000-0000-0000-0000-000000000000' } },
    ],
    ['slug paths', { filter: { $slugPath: 'travel' } }],
  ])('rejects %s in a flat collection', (_, options) =>
    withPublisher(async (client) => {
      await syncIndexSpec(client, { collections: [flat] })
      const error = await rejectionOf(listItems(client, 'path-topics', options))
      expect(error.code).toBe('BL013')
    }),
  )
})

describe('tree fields', () => {
  async function fields(client: PoolClient, id: string) {
    const { rows } = await client.query(
      `select app_public.collection_item_tree_path(i) as draft_ids,
         app_public.collection_item_tree_path(i, true) as live_ids,
         app_public.collection_item_slug_path(i) as draft_slug,
         app_public.collection_item_slug_path(i, true) as live_slug
       from app_public.collection_item i where i.id = $1`,
      [id],
    )
    return rows[0]
  }

  async function ancestors(client: PoolClient, id: string, published = false) {
    const { rows } = await client.query<{ data: Record<string, unknown> }>(
      `select a.* from app_public.collection_item i,
         app_public.collection_item_ancestors(i, $2) a
       where i.id = $1`,
      [id, published],
    )
    return names(rows)
  }

  test('reads the ids and slugs from the root down to an item, draft and live', () =>
    withPublisher(async (client) => {
      await begin(client)
      const { travel, islands, beaches } = await travelTree(client)
      await publish(client, [islands.id, beaches.id])
      expect(await fields(client, beaches.id)).toEqual({
        draft_ids: [travel.id, islands.id, beaches.id],
        live_ids: [islands.id, beaches.id],
        draft_slug: 'travel/islands/beaches',
        live_slug: null,
      })
      expect(await ancestors(client, beaches.id)).toEqual(['Travel', 'Islands'])
      expect(await ancestors(client, beaches.id, true)).toEqual(['Islands'])
      expect(await ancestors(client, travel.id)).toEqual([])
    }))

  test.each([
    [
      'tree paths',
      'select app_public.collection_item_tree_path(i) from app_public.collection_item i where i.id = $1',
    ],
    [
      'slug paths',
      'select app_public.collection_item_slug_path(i) from app_public.collection_item i where i.id = $1',
    ],
    [
      'ancestors',
      'select a.id from app_public.collection_item i, app_public.collection_item_ancestors(i) a where i.id = $1',
    ],
  ])('keeps draft %s from a session that reads live content only', (_, read) =>
    withPublisher(async (client) => {
      await begin(client)
      const { islands } = await travelTree(client)
      const post = await create(
        client,
        {
          title: 'Public',
          day: '2026-01-01',
          topic: itemReference('path-topics', islands.id),
          tags: [],
        },
        null,
        'tree-posts',
      )
      await readAsSite(client)
      const error = await rejectionOf(client.query(read, [post.id]))
      expect(error.code).toBe('42501')
    }),
  )
})
