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
import { readAsSite, rejectionOf, updateItem } from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import { withPublisher } from '../helpers/publish.js'

const postsOf = (target: typeof topics | typeof flat) =>
  defineCollection({
    name: 'referrer-posts',
    titleField: 'title',
    publishable: true,
    publicRead: true,
    fields: z.object({
      title: field.string(),
      day: field.date({ index: true }),
      topic: reference(target, { index: true }),
      tags: reference(target, { index: true, multiple: true }),
    }),
  })

interface Read {
  field?: string
  within?: boolean
  published?: boolean
  desc?: boolean
  first?: number | null
}

/** The titles of the posts referencing each target, keyed by the target's id. */
async function referrers(
  client: PoolClient,
  targets: readonly string[],
  read: Read = {},
) {
  const { rows } = await client.query<{ target_id: string; title: string }>(
    `select r.target_id, i.data ->> 'title' as title
     from app_private.collection_referrer_ids('referrer-posts', $1, $2, $3, $4, $5, $6, $7) with ordinality r
     join app_public.collection_item i on i.id = r.item_id
     order by r.ordinality`,
    [
      read.field ?? 'topic',
      read.within ?? false,
      targets,
      read.published ?? false,
      'day',
      read.desc ?? false,
      read.first ?? null,
    ],
  )
  return Object.groupBy(rows, (row) => row.target_id)
}

const titles = (rows: { title: string }[] | undefined) =>
  rows?.map((row) => row.title)

async function travelTree(client: PoolClient) {
  await syncIndexSpec(client, { collections: [topics, postsOf(topics)] })
  const travel = await create(client, topic('Travel'), 'a0')
  const islands = await create(client, topic('Islands', travel.id), 'a0')
  const beaches = await create(client, topic('Beaches', islands.id))
  const news = await create(client, topic('News'), 'a1')
  return { travel, islands, beaches, news }
}

const post = (
  client: PoolClient,
  title: string,
  day: number,
  topicId: string | null,
  tagIds: readonly string[] = [],
) =>
  create(
    client,
    {
      title,
      day: `2026-01-0${day}`,
      topic: topicId ? itemReference('path-topics', topicId) : null,
      tags: tagIds.map((id) => itemReference('path-topics', id)),
    },
    null,
    'referrer-posts',
  )

describe('collection referrers', () => {
  test('lists the referrers of each target in read order, at most first of them', () =>
    withPublisher(async (client) => {
      const { travel, islands, news } = await travelTree(client)
      await post(client, 'One', 1, travel.id)
      await post(client, 'Two', 2, travel.id)
      await post(client, 'Three', 3, travel.id)
      await post(client, 'Four', 4, islands.id)
      const read = await referrers(client, [travel.id, news.id, islands.id], {
        desc: true,
        first: 2,
      })
      expect(titles(read[travel.id])).toEqual(['Three', 'Two'])
      expect(titles(read[islands.id])).toEqual(['Four'])
      expect(read[news.id]).toBeUndefined()
    }))

  test('lists the referrers of a multi-valued field once each', () =>
    withPublisher(async (client) => {
      const { islands, news } = await travelTree(client)
      await post(client, 'One', 1, null, [news.id, islands.id])
      await post(client, 'Two', 2, null, [news.id, news.id])
      const read = await referrers(client, [news.id, islands.id], {
        field: 'tags',
      })
      expect(titles(read[news.id])).toEqual(['One', 'Two'])
      expect(titles(read[islands.id])).toEqual(['One'])
    }))

  test('lists the referrers of a target and the items below it with within', () =>
    withPublisher(async (client) => {
      const { travel, islands, beaches, news } = await travelTree(client)
      await client.query(
        `select app_public.import_collection_items('path-topics', $1::jsonb)`,
        [
          JSON.stringify(
            Array.from({ length: 200 }, (_, index) =>
              topic(`Port ${index}`, news.id),
            ),
          ),
        ],
      )
      await post(client, 'One', 1, travel.id)
      await post(client, 'Two', 2, beaches.id)
      await post(client, 'Three', 3, islands.id)
      await post(client, 'Four', 4, news.id)
      const read = await referrers(client, [travel.id, islands.id, news.id], {
        within: true,
      })
      expect(titles(read[travel.id])).toEqual(['One', 'Two', 'Three'])
      expect(titles(read[islands.id])).toEqual(['Two', 'Three'])
      expect(titles(read[news.id])).toEqual(['Four'])
    }))

  test('reads live references through the live tree with published', () =>
    withPublisher(async (client) => {
      const { travel, islands, news } = await travelTree(client)
      const one = await post(client, 'One', 1, islands.id)
      await post(client, 'Two', 2, travel.id)
      await publish(client)
      await updateItem(client, one.id, {
        title: 'One',
        day: '2026-01-01',
        topic: itemReference('path-topics', news.id),
        tags: [],
      })
      await updateItem(client, islands.id, topic('Islands', news.id))
      await post(client, 'Three', 3, travel.id)

      const live = await referrers(client, [travel.id, news.id], {
        within: true,
        published: true,
      })
      expect(titles(live[travel.id])).toEqual(['One', 'Two'])
      expect(live[news.id]).toBeUndefined()
      const draft = await referrers(client, [travel.id, news.id], {
        within: true,
      })
      expect(titles(draft[travel.id])).toEqual(['Two', 'Three'])
      expect(titles(draft[news.id])).toEqual(['One'])
    }))

  test.each([
    ['a field that is not indexed', { field: 'title' }],
    ['a field holding no references', { field: 'day' }],
  ])('rejects %s', (_, read) =>
    withPublisher(async (client) => {
      const { travel } = await travelTree(client)
      const error = await rejectionOf(referrers(client, [travel.id], read))
      expect(error.code).toBe('BL013')
    }),
  )

  test('rejects within for targets that form no tree', () =>
    withPublisher(async (client) => {
      await syncIndexSpec(client, { collections: [flat, postsOf(flat)] })
      const flatTopic = await create(client, topic('Flat'))
      const error = await rejectionOf(
        referrers(client, [flatTopic.id], { within: true }),
      )
      expect(error.code).toBe('BL013')
    }))

  test('rejects drafts the session may not read', () =>
    withPublisher(async (client) => {
      const { travel } = await travelTree(client)
      await readAsSite(client)
      const error = await rejectionOf(referrers(client, [travel.id]))
      expect(error.code).toBe('42501')
    }))
})
