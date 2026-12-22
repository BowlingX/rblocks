import type { PoolClient } from 'pg'

import { randomBytes } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import { rejectionOf } from '../helpers/collections.js'
import {
  documentIds,
  publishSeeded,
  readDocuments,
  seedPages,
} from '../helpers/document-reads.js'
import { observeNotifications } from '../helpers/notifications.js'
import {
  asOwner,
  openOwnerClient,
  withOwner,
  withUser,
} from '../helpers/pg-session.js'
import { becomePublisher } from '../helpers/publish.js'
import { createDocumentWithContent } from '../helpers/tree.js'

async function indexMeta(client: PoolClient) {
  const type = `post-${randomBytes(4).toString('hex')}`
  await withOwner(client, () =>
    client.query('select app_private.sync_index_fields(null, $1, $2::jsonb)', [
      type,
      JSON.stringify([
        {
          key: 'date',
          kind: 'time',
          multiple: false,
          unique: false,
          paths: ['$.date'],
        },
        {
          key: 'category',
          kind: 'text',
          multiple: false,
          unique: false,
          paths: ['$.category'],
        },
        {
          key: 'tags',
          kind: 'text',
          multiple: true,
          unique: false,
          paths: ['$.tags[*]'],
        },
      ]),
    ]),
  )
  return type
}

async function seedPosts(client: PoolClient, type: string) {
  const nodes = await seedPages(client, [
    {
      key: 'march',
      type,
      meta: { date: '2026-03-01', category: 'news', tags: ['a', 'b'] },
    },
    {
      key: 'january',
      type,
      meta: { date: '2026-01-01', category: 'news', tags: ['a'] },
    },
    { key: 'undated', type, meta: { category: 'guides', tags: [] } },
    {
      key: 'june',
      type,
      meta: { date: '2026-06-01', category: 'guides', tags: ['b'] },
    },
  ])
  await publishSeeded(client, nodes)
  const ids = documentIds(nodes)
  const namesOf = async (read: Parameters<typeof readDocuments>[2] = {}) =>
    (await readDocuments(client, ids, read)).map((row) => row.name)
  return { nodes, ids, namesOf, id: (key: string) => nodes.get(key)!.id! }
}

describe('document meta index', () => {
  test('filters pages of one type by indexed meta fields, single-valued and lists', () =>
    withUser(async (client) => {
      const type = await indexMeta(client)
      const { namesOf } = await seedPosts(client, type)

      expect(
        await namesOf({ filter: { $type: type, date: { gte: '2026-02-01' } } }),
      ).toEqual(['march', 'june'])
      expect(
        await namesOf({ filter: { $type: { eq: type }, category: 'guides' } }),
      ).toEqual(['undated', 'june'])
      expect(
        await namesOf({
          filter: { $type: { in: [type] }, category: 'guides' },
        }),
      ).toEqual(['undated', 'june'])
      expect(await namesOf({ filter: { $type: type, date: null } })).toEqual([
        'undated',
      ])
      expect(
        await namesOf({ filter: { $type: type, tags: { all: ['a', 'b'] } } }),
      ).toEqual(['march'])
      expect(
        await namesOf({ filter: { $type: type, tags: { ne: 'a' } } }),
      ).toEqual(['undated', 'june'])
    }))

  test('sorts by a meta field with pages lacking a value last ascending, first descending, across cursors', () =>
    withUser(async (client) => {
      const type = await indexMeta(client)
      const { namesOf, id } = await seedPosts(client, type)
      const byDate = { filter: { $type: type }, sort: 'date' }

      expect(await namesOf(byDate)).toEqual([
        'january',
        'march',
        'june',
        'undated',
      ])
      expect(await namesOf({ ...byDate, desc: true })).toEqual([
        'undated',
        'june',
        'march',
        'january',
      ])
      expect(await namesOf({ ...byDate, after: id('march') })).toEqual([
        'june',
        'undated',
      ])
      expect(
        await namesOf({ ...byDate, desc: true, after: id('undated') }),
      ).toEqual(['june', 'march', 'january'])
      expect(await namesOf({ ...byDate, offset: 1, first: 2 })).toEqual([
        'march',
        'june',
      ])
      expect(
        await namesOf({
          filter: { $type: type, date: { gte: '2026-02-01' } },
          sort: 'date',
          desc: true,
        }),
      ).toEqual(['june', 'march'])
      expect(
        await namesOf({ filter: { $type: type, date: null }, sort: 'date' }),
      ).toEqual(['undated'])
    }))

  test('a draft meta change stays out of live reads until it is published', () =>
    withUser(async (client) => {
      const type = await indexMeta(client)
      const { namesOf, id } = await seedPosts(client, type)
      await client.query(
        `update app_public.document_variant
         set current_metadata = jsonb_set(current_metadata, '{fields,category}', '"news"')
         where document_id = $1`,
        [id('june')],
      )
      const news = { filter: { $type: type, category: 'news' } }

      expect(await namesOf(news)).toEqual(['march', 'january'])
      expect(await namesOf({ ...news, published: false })).toEqual([
        'march',
        'january',
        'june',
      ])
    }))

  test('a scheduled variant brings its own meta values at its moment', () =>
    withUser(async (client) => {
      const type = await indexMeta(client)
      const { namesOf, id } = await seedPosts(client, type)
      const { rows } = await client.query<{ id: string }>(
        `select id from app_public.create_document_variant($1, 'Later')`,
        [id('january')],
      )
      await asOwner(client, () =>
        client.query(
          `update app_public.document_variant
           set start_at = now() + interval '1 day', status = 'published',
               current_metadata = jsonb_set(current_metadata, '{fields,category}', '"guides"'),
               published_data = current_content,
               published_metadata = jsonb_set(current_metadata, '{fields,category}', '"guides"')
           where id = $1`,
          [rows[0]!.id],
        ),
      )
      const guides = { filter: { $type: type, category: 'guides' } }

      expect(await namesOf(guides)).toEqual(['undated', 'june'])
      expect(
        await namesOf({ ...guides, at: new Date(Date.now() + 2 * 86_400_000) }),
      ).toEqual(['january', 'undated', 'june'])
    }))

  test('a reindex indexes the meta of pages saved before their field', () =>
    withUser(async (client) => {
      const nodes = await seedPages(client, [
        { key: 'early', type: 'late-indexed', meta: { category: 'news' } },
      ])
      await publishSeeded(client, nodes)
      const [docId] = documentIds(nodes)
      await withOwner(client, async () => {
        await client.query(
          'select app_private.sync_index_fields(null, $1, $2::jsonb)',
          [
            'late-indexed',
            JSON.stringify([
              {
                key: 'category',
                kind: 'text',
                multiple: false,
                unique: false,
                paths: ['$.category'],
              },
            ]),
          ],
        )
        await client.query(
          'select app_private.reindex_documents_batch(null, 100000)',
        )
      })

      const rows = await readDocuments(client, [docId!], {
        filter: { $type: 'late-indexed', category: 'news' },
      })
      expect(rows.map((row) => row.name)).toEqual(['early'])
    }))

  test('meta keys need a single $type', () =>
    withUser(async (client) => {
      const type = await indexMeta(client)
      const { ids } = await seedPosts(client, type)

      const error = await rejectionOf(
        readDocuments(client, ids, { filter: { category: 'news' } }),
      )

      expect(error.code).toBe('BL013')
    }))

  test('a draft meta change announces the document and variant', async () => {
    let id = ''
    try {
      const events = await observeNotifications(
        ['document_meta:changed'],
        async (client) => {
          await becomePublisher(client)
          id = await createDocumentWithContent(client)
          await client.query(
            `update app_public.document_variant
             set current_metadata = '{"type": "page", "fields": {"title": "Moved"}}'
             where id = $1`,
            [id],
          )
        },
        1,
      )

      expect(events.map((event) => event.payload)).toContainEqual({
        documentId: id,
        variantId: id,
        type: 'page',
      })
    } finally {
      await using owner = await openOwnerClient()
      if (id)
        await owner.client.query(
          `delete from app_public.document where id = $1`,
          [id],
        )
    }
  })
})
