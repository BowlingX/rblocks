import type { PoolClient } from 'pg'

import { orderIndexBetween } from '@rblocks/core/cms/tree-order'
import { defineCollection, field } from '@rblocks/core/schema'
import { describe, expect, test } from 'vitest'
import * as z from 'zod'

import { syncIndexSpec } from '../helpers/index-spec.js'
import { becomeUser, withOwner, withRootDb } from '../helpers/pg-session.js'

const redirects = defineCollection({
  name: 'redirects',
  titleField: 'source',
  publishable: true,
  publicRead: true,
  fields: z.object({
    source: field.string({ index: 'unique' }),
    target: field.string(),
    permanent: field.boolean({ index: true }),
    hits: field.number({ index: true }).optional(),
    since: field.date({ index: true }).optional(),
    tags: field.array(field.string({ index: true })),
    cta: field
      .discriminatedUnion('kind', [
        z.object({
          kind: z.literal('link'),
          label: field.string({ index: true }),
        }),
        z.object({ kind: z.literal('none') }),
      ])
      .optional(),
  }),
})

const submissions = defineCollection({
  name: 'submissions',
  titleField: 'email',
  fields: z.object({
    email: field.string(),
    message: field.string({ widget: 'textarea' }),
    form: field.enum({ options: ['contact', 'newsletter'], index: true }),
  }),
})

const faqs = defineCollection({
  name: 'faqs',
  titleField: 'question',
  sortable: true,
  publishable: true,
  fields: z.object({ question: field.string(), answer: field.richtext() }),
})

interface Item {
  id: string
  revision: number
  status: string
  order_index: string | null
  published_data: unknown
  deleted_at: Date | null
}

async function begin(
  client: PoolClient,
  collections = [redirects, submissions, faqs],
) {
  await becomeUser(client)
  await syncIndexSpec(client, { collections })
}

async function create(client: PoolClient, collection: string, data: object) {
  const { rows } = await client.query<Item>(
    'select * from app_public.create_collection_item($1, $2::jsonb)',
    [collection, JSON.stringify(data)],
  )
  return rows[0]!
}

function redirect(source: string, extra: object = {}) {
  return { source, target: '/new', permanent: false, tags: [], ...extra }
}

async function list(
  client: PoolClient,
  collection: string,
  options: {
    published?: boolean
    filter?: object
    sort?: string
    desc?: boolean
    search?: string
    after?: string
    first?: number
  } = {},
) {
  const { rows } = await client.query<Item & { data: Record<string, string> }>(
    `select * from app_public.collection_items($1, $2, $3::jsonb, $4, $5, $6, $7, $8)`,
    [
      collection,
      options.published ?? false,
      options.filter ? JSON.stringify(options.filter) : null,
      options.sort ?? null,
      options.desc ?? false,
      options.search ?? null,
      options.after ?? null,
      options.first ?? 50,
    ],
  )
  return rows
}

const sources = (rows: { data: Record<string, string> }[]) =>
  rows.map((row) => row.data['source'])

describe('collection items', () => {
  test('saves drafts with revisions and leaves unchanged data alone', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const created = await create(client, 'redirects', redirect('/old'))
      expect(created).toMatchObject({
        revision: 1,
        status: 'draft',
        published_data: null,
      })

      const update = (data: object, revision: number) =>
        client.query<Item>(
          'select * from app_public.update_collection_item($1, $2::jsonb, $3)',
          [created.id, JSON.stringify(data), revision],
        )
      expect((await update(redirect('/older'), 1)).rows[0]).toMatchObject({
        revision: 2,
      })
      expect((await update(redirect('/older'), 2)).rows[0]).toMatchObject({
        revision: 2,
      })

      const { rows } = await client.query<Item>(
        'select * from app_public.delete_collection_item($1, 2)',
        [created.id],
      )
      expect(rows[0]!.deleted_at).not.toBeNull()
      expect(await list(client, 'redirects')).toEqual([])
    })
  })

  test('refuses a write against a stale revision', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const created = await create(client, 'redirects', redirect('/a'))
      await client.query(
        'select * from app_public.update_collection_item($1, $2::jsonb, 1)',
        [created.id, JSON.stringify(redirect('/b'))],
      )

      await expect(
        client.query(
          'select * from app_public.update_collection_item($1, $2::jsonb, 1)',
          [created.id, JSON.stringify(redirect('/c'))],
        ),
      ).rejects.toMatchObject({ code: 'BL011', detail: '2' })
    })
  })

  test('keeps a unique value with the item that holds it as draft or live data', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const first = await create(client, 'redirects', redirect('/a'))
      await withOwner(client, () =>
        client.query('select app_private.publish_collection_items($1)', [
          [first.id],
        ]),
      )
      await client.query(
        'select * from app_public.update_collection_item($1, $2::jsonb, 1)',
        [first.id, JSON.stringify(redirect('/b'))],
      )

      await expect(
        create(client, 'redirects', redirect('/a')),
      ).rejects.toMatchObject({
        code: '23505',
        constraint: 'collection_item_value_unique_text',
      })
    })
  })

  test('serves drafts as live data without a publish flow and keeps private collections private', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      await create(client, 'submissions', {
        email: 'a@example.com',
        message: 'Hi',
        form: 'contact',
      })
      expect(
        await list(client, 'submissions', { published: true }),
      ).toHaveLength(1)
      const live = await create(client, 'redirects', redirect('/live'))
      await withOwner(client, () =>
        client.query('select app_private.publish_collection_items($1)', [
          [live.id],
        ]),
      )

      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read_published', true)`,
      )
      expect(
        sources(await list(client, 'redirects', { published: true })),
      ).toEqual(['/live'])
      await expect(
        list(client, 'submissions', { published: true }),
      ).rejects.toMatchObject({ code: '42501' })
    })
  })

  test('filters, sorts and pages by indexed values, single-valued fields without a value last', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      await client.query(
        'select app_public.import_collection_items($1, $2::jsonb)',
        [
          'redirects',
          JSON.stringify([
            redirect('/c', {
              hits: 3,
              permanent: true,
              tags: ['x'],
              since: '2025-06-01',
            }),
            redirect('/a', { hits: 1, tags: ['x', 'y'] }),
            redirect('/n'),
            redirect('/b', {
              hits: 2,
              permanent: true,
              since: '2026-02-01',
              cta: { kind: 'link', label: 'Go' },
            }),
            redirect('/e', { hits: 5 }),
          ]),
        ],
      )

      const first = await list(client, 'redirects', { sort: 'hits', first: 2 })
      expect(sources(first)).toEqual(['/a', '/b'])
      const second = await list(client, 'redirects', {
        sort: 'hits',
        first: 2,
        after: first[1]!.id,
      })
      expect(sources(second)).toEqual(['/c', '/e'])
      expect(
        sources(
          await list(client, 'redirects', {
            sort: 'hits',
            after: second[1]!.id,
          }),
        ),
      ).toEqual(['/n'])
      expect(
        sources(
          await list(client, 'redirects', {
            sort: 'hits',
            desc: true,
            first: 2,
          }),
        ),
      ).toEqual(['/n', '/e'])

      expect(
        sources(
          await list(client, 'redirects', {
            filter: { permanent: true },
            sort: 'source',
          }),
        ),
      ).toEqual(['/b', '/c'])
      expect(
        sources(
          await list(client, 'redirects', {
            filter: { hits: { gte: 2, lt: 5 } },
            sort: 'hits',
          }),
        ),
      ).toEqual(['/b', '/c'])
      expect(
        sources(
          await list(client, 'redirects', {
            filter: { tags: 'x' },
            sort: 'source',
          }),
        ),
      ).toEqual(['/a', '/c'])
      expect(
        sources(
          await list(client, 'redirects', {
            filter: { since: { lt: '2026-01-01' } },
          }),
        ),
      ).toEqual(['/c'])
      expect(
        sources(
          await list(client, 'redirects', {
            filter: { 'cta.label': { in: ['Go', 'Stop'] } },
          }),
        ),
      ).toEqual(['/b'])

      const { rows } = await client.query<{ count: number }>(
        `select app_public.collection_items_count('redirects', false, '{"permanent": false}'::jsonb, null, 2) as count`,
      )
      expect(rows[0]!.count).toBe(3)
    })
  })

  test('refuses a filter on a field the collection does not index', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      await expect(
        list(client, 'redirects', { filter: { target: '/new' } }),
      ).rejects.toMatchObject({ code: 'BL013' })
    })
  })

  test('finds items by their searchable fields, ranking the title first', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      await create(client, 'faqs', {
        question: 'Shipping times',
        answer: { type: 'doc' },
      })
      await create(client, 'faqs', {
        question: 'Returns',
        answer: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Shipping is free for returns' }],
            },
          ],
        },
      })

      const found = await list(client, 'faqs', { search: 'shipping' })
      expect(found.map((row) => row.data['question'])).toEqual([
        'Shipping times',
        'Returns',
      ])
    })
  })

  test('keeps sortable items in their fractional order', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const [one, two, three] = [
        await create(client, 'faqs', {
          question: 'One',
          answer: { type: 'doc' },
        }),
        await create(client, 'faqs', {
          question: 'Two',
          answer: { type: 'doc' },
        }),
        await create(client, 'faqs', {
          question: 'Three',
          answer: { type: 'doc' },
        }),
      ]
      expect([one!.order_index, two!.order_index, three!.order_index]).toEqual([
        'a0',
        'a1',
        'a2',
      ])

      await client.query(
        'select * from app_public.move_collection_item($1, $2)',
        [three!.id, orderIndexBetween(one!.order_index, two!.order_index)],
      )
      expect(
        (await list(client, 'faqs')).map((row) => row.data['question']),
      ).toEqual(['One', 'Three', 'Two'])

      await expect(
        client.query('select * from app_public.move_collection_item($1, $2)', [
          one!.id,
          'b',
        ]),
      ).rejects.toMatchObject({
        code: '23514',
        constraint: 'collection_item_order_key',
      })
    })
  })

  test('appends order keys exactly like the client library', async () => {
    await withRootDb(async (client) => {
      const keys = [
        'a0',
        'az',
        'azz',
        'bzz',
        'Zz',
        'Yzz',
        'A00000000000000000000000001',
        'a1V',
        'b0z',
      ]
      let key: string | null = null
      for (let step = 0; step < 300; step += 1) {
        key = orderIndexBetween(key, null)
        keys.push(key)
      }
      const { rows } = await client.query<{ next: string }>(
        'select app_private.order_key_after(key) as next from unnest($1::text[]) with ordinality as k(key, n) order by n',
        [keys],
      )
      expect(rows.map((row) => row.next)).toEqual(
        keys.map((before) => orderIndexBetween(before, null)),
      )
    })
  })

  test('reindexes items when a field becomes unique, keeping values already taken twice', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      for (const message of ['Hi', 'Again']) {
        await create(client, 'submissions', {
          email: 'a@example.com',
          message,
          form: 'contact',
        })
      }
      const indexed = defineCollection({
        ...submissions,
        fields: z.object({
          email: field.string({ index: 'unique' }),
          message: field.string({ widget: 'textarea' }),
          form: field.enum({ options: ['contact', 'newsletter'], index: true }),
        }),
      })
      expect(
        await syncIndexSpec(client, {
          collections: [redirects, indexed, faqs],
        }),
      ).toBe(1)
      await withOwner(client, () =>
        client.query(
          `select app_private.reindex_collection_batch(id, null, 100), app_private.finish_collection_reindex(id)
           from app_public.collection where name = 'submissions'`,
        ),
      )

      const found = await list(client, 'submissions', {
        filter: { email: 'a@example.com' },
      })
      expect(found.map((row) => row.data['message'])).toEqual(['Hi', 'Again'])
    })
  })

  test('retires a collection the app stops defining', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      await syncIndexSpec(client, { collections: [redirects, faqs] })

      await expect(
        create(client, 'submissions', {
          email: 'a@example.com',
          message: 'Hi',
          form: 'contact',
        }),
      ).rejects.toMatchObject({ code: 'BL012' })
    })
  })
})
