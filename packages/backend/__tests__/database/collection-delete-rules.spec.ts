import type { PoolClient } from 'pg'

import { itemReference, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'
import { describe, expect, test } from 'vitest'
import * as z from 'zod'

import { createItem, deleteItem, updateItem } from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import { withOwner } from '../helpers/pg-session.js'
import { currentDraftId, withPublisher } from '../helpers/publish.js'

const tags = defineCollection({
  name: 'rule-tags',
  titleField: 'name',
  publishable: true,
  fields: z.object({ name: field.string() }),
})

const sections = defineCollection({
  name: 'rule-sections',
  titleField: 'name',
  parentField: 'parent',
  fields: z.object({
    name: field.string(),
    parent: reference('rule-sections', { index: true }),
  }),
})

const posts = defineCollection({
  name: 'rule-posts',
  titleField: 'title',
  publishable: true,
  fields: z.object({
    title: field.string(),
    tag: reference(tags, { index: true, onDelete: 'remove' }),
    tags: reference(tags, { multiple: true, onDelete: 'remove' }),
    kept: reference(tags),
    section: reference(sections, { onDelete: 'remove' }),
  }),
})

const topics = defineCollection({
  name: 'rule-topics',
  titleField: 'name',
  parentField: 'parent',
  fields: z.object({
    name: field.string(),
    parent: reference('rule-topics', { index: true, onDelete: 'remove' }),
  }),
})

const tagRef = (id: string) => itemReference('rule-tags', id)

async function begin(client: PoolClient) {
  await syncIndexSpec(client, { collections: [tags, posts, topics, sections] })
}

async function rowOf(client: PoolClient, id: string) {
  const { rows } = await client.query<{
    data: Record<string, unknown>
    revision: number
  }>('select data, revision from app_public.collection_item where id = $1', [
    id,
  ])
  return rows[0]!
}

async function pendingOps(client: PoolClient, id: string) {
  const { rows } = await client.query<{ operation: string }>(
    `select operation::text from app_public.publish_operation
     where publish_id = $1 and target_id = $2 and status = 'pending'`,
    [await currentDraftId(client), id],
  )
  return rows.map((row) => row.operation)
}

describe('delete rules', () => {
  test('removes references in rule fields and keeps the others', () =>
    withPublisher(async (client) => {
      await begin(client)
      const [news, travel] = [
        await createItem(client, 'rule-tags', { name: 'News' }),
        await createItem(client, 'rule-tags', { name: 'Travel' }),
      ]
      const post = await createItem(client, 'rule-posts', {
        title: 'Hello',
        tag: tagRef(news.id),
        tags: [
          tagRef(travel.id),
          { ...tagRef(news.id), id: news.id.toUpperCase() },
        ],
        kept: tagRef(news.id),
      })
      await deleteItem(client, news.id)

      const { data, revision } = await rowOf(client, post.id)
      expect(data).toEqual({
        title: 'Hello',
        tag: null,
        tags: [tagRef(travel.id)],
        kept: tagRef(news.id),
      })
      expect(revision).toBe(post.revision + 1)
      const { rows: refs } = await client.query<{ item_id: string }>(
        `select item_id from app_public.content_ref
         where source_item_id = $1 and in_draft order by item_id`,
        [post.id],
      )
      expect(refs.map((ref) => ref.item_id)).toEqual(
        [news.id, travel.id].toSorted(),
      )
      const { rows: filtered } = await client.query(
        `select id from app_public.collection_items('rule-posts', false, $1::jsonb)`,
        [JSON.stringify({ tag: news.id })],
      )
      expect(filtered).toEqual([])
      expect(await pendingOps(client, post.id)).toEqual(['publish_content'])
    }))

  test('keeps a pending unpublish of a referring item', () =>
    withPublisher(async (client) => {
      await begin(client)
      const news = await createItem(client, 'rule-tags', { name: 'News' })
      const post = await createItem(client, 'rule-posts', {
        title: 'Hello',
        tag: tagRef(news.id),
        tags: [],
        kept: null,
      })
      await withOwner(client, () =>
        client.query(
          `select app_private.set_collection_items_live($1::uuid[], true)`,
          [[news.id, post.id]],
        ),
      )
      await client.query(
        'select app_public.queue_collection_item_unpublish($1)',
        [post.id],
      )
      await deleteItem(client, news.id)
      expect((await rowOf(client, post.id)).data['tag']).toBeNull()
      expect(await pendingOps(client, post.id)).toEqual(['unpublish'])
    }))

  test('takes references to deleted items out of a restored item', () =>
    withPublisher(async (client) => {
      await begin(client)
      const news = await createItem(client, 'rule-tags', { name: 'News' })
      const post = await createItem(client, 'rule-posts', {
        title: 'Hello',
        tag: tagRef(news.id),
        tags: [tagRef(news.id)],
        kept: null,
      })
      await deleteItem(client, post.id)
      await deleteItem(client, news.id)
      await client.query(
        `select app_public.restore_collection_item($1, revision)
         from app_public.collection_item where id = $1`,
        [post.id],
      )
      expect((await rowOf(client, post.id)).data).toMatchObject({
        tag: null,
        tags: [],
      })
    }))

  test('takes references to deleted items out of written data', () =>
    withPublisher(async (client) => {
      await begin(client)
      const news = await createItem(client, 'rule-tags', { name: 'News' })
      await deleteItem(client, news.id)
      const refs = {
        tag: tagRef(news.id),
        tags: [tagRef(news.id)],
        kept: tagRef(news.id),
      }
      const created = await createItem(client, 'rule-posts', {
        title: 'Created',
        ...refs,
      })
      const updated = await createItem(client, 'rule-posts', {
        title: 'Updated',
        tag: null,
        tags: [],
        kept: null,
      })
      await updateItem(client, updated.id, { title: 'Updated', ...refs })

      for (const id of [created.id, updated.id]) {
        expect((await rowOf(client, id)).data).toMatchObject({
          tag: null,
          tags: [],
          kept: tagRef(news.id),
        })
      }
    }))

  test('makes the children of a deleted parent roots when the parent field removes references', () =>
    withPublisher(async (client) => {
      await begin(client)
      const parent = await createItem(client, 'rule-topics', {
        name: 'Parent',
        parent: null,
      })
      const child = await createItem(client, 'rule-topics', {
        name: 'Child',
        parent: itemReference('rule-topics', parent.id),
      })
      await deleteItem(client, parent.id)
      expect((await rowOf(client, child.id)).data['parent']).toBeNull()
    }))

  test('removes references to every item of a trashed subtree', () =>
    withPublisher(async (client) => {
      await begin(client)
      const parent = await createItem(client, 'rule-sections', {
        name: 'Parent',
        parent: null,
      })
      const child = await createItem(client, 'rule-sections', {
        name: 'Child',
        parent: itemReference('rule-sections', parent.id),
      })
      const post = await createItem(client, 'rule-posts', {
        title: 'Hello',
        tag: null,
        tags: [],
        kept: null,
        section: itemReference('rule-sections', child.id),
      })
      await deleteItem(client, parent.id)
      expect((await rowOf(client, post.id)).data['section']).toBeNull()
    }))
})
