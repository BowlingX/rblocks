import type { PoolClient } from 'pg'

import { orderIndexBetween } from '@rblocks/core/cms/tree-order'
import { defineCollection, field } from '@rblocks/core/schema'
import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import * as z from 'zod'

import {
  countItems,
  createItem,
  deleteItem,
  listItems,
  readAsSite,
  redirect,
  redirects,
  refusal,
  rejectionOf,
  sources,
  submissions,
  updateItem,
  type Item,
} from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import {
  becomeOwner,
  becomeUser,
  openOwnerClient,
  withOwner,
  withRootDb,
} from '../helpers/pg-session.js'
import { committed, dropCollection, dropItems, race } from '../helpers/races.js'

const links = defineCollection({
  name: 'links',
  titleField: 'label',
  publicRead: true,
  fields: z.object({ label: field.string({ index: true }) }),
})

const faqs = defineCollection({
  name: 'faqs',
  titleField: 'question',
  sortable: true,
  publishable: true,
  fields: z.object({ question: field.string(), answer: field.richtext() }),
})

async function begin(
  client: PoolClient,
  collections = [redirects, submissions, faqs, links],
) {
  await becomeUser(client)
  await syncIndexSpec(client, { collections })
}

describe('collection items', () => {
  test('saves drafts with revisions and leaves unchanged data alone', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const created = await createItem(client, 'redirects', redirect('/old'))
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
      expect(await listItems(client, 'redirects')).toEqual([])
    })
  })

  test('names who created an item and who last changed it, nobody once the user is gone', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const created = await createItem(client, 'redirects', redirect('/a'))
      const editors = async () => {
        const { rows } = await client.query(
          `select (app_public.collection_item_created_by_user(i)).name as created,
                  (app_public.collection_item_updated_by_user(i)).name as updated
           from app_public.collection_item i where i.id = $1`,
          [created.id],
        )
        return rows[0]
      }
      expect(await editors()).toEqual({
        created: 'Test User',
        updated: 'Test User',
      })

      await becomeOwner(client)
      await becomeUser(client, 'second-editor', 'second@example.com', 'Second')
      await updateItem(client, created.id, redirect('/b'))
      expect(await editors()).toEqual({
        created: 'Test User',
        updated: 'Second',
      })

      await withOwner(client, () =>
        client.query(`delete from app_auth."user" where id = 'second-editor'`),
      )
      expect(await editors()).toEqual({ created: 'Test User', updated: null })
    })
  })

  test('refuses a write against a stale revision', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const created = await createItem(client, 'redirects', redirect('/a'))
      await client.query(
        'select * from app_public.update_collection_item($1, $2::jsonb, 1)',
        [created.id, JSON.stringify(redirect('/b'))],
      )

      await expect(
        client.query(
          'select * from app_public.update_collection_item($1, $2::jsonb, 1)',
          [created.id, JSON.stringify(redirect('/c'))],
        ),
      ).rejects.toMatchObject({ code: 'BL011', detail: '{"revision" : 2}' })
    })
  })

  test('keeps a unique value with the item that holds it as draft or live data', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const first = await createItem(client, 'redirects', redirect('/a'))
      await withOwner(client, () =>
        client.query('select app_private.set_collection_items_live($1, true)', [
          [first.id],
        ]),
      )
      await client.query(
        'select * from app_public.update_collection_item($1, $2::jsonb, 1)',
        [first.id, JSON.stringify(redirect('/b'))],
      )

      const error = await rejectionOf(
        createItem(client, 'redirects', redirect('/a')),
      )
      expect(error.code).toBe('BL015')
      expect(JSON.parse(error.detail)).toEqual([
        expect.objectContaining({
          field: 'source',
          value: '/a',
          holderId: first.id,
          holderTitle: '/b',
        }),
      ])
    })
  })

  test('serves drafts as live data without a publish flow and keeps private collections private', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      await createItem(client, 'submissions', {
        email: 'a@example.com',
        message: 'Hi',
        form: 'contact',
      })
      expect(
        await listItems(client, 'submissions', { published: true }),
      ).toHaveLength(1)
      const live = await createItem(client, 'redirects', redirect('/live'))
      await withOwner(client, () =>
        client.query('select app_private.set_collection_items_live($1, true)', [
          [live.id],
        ]),
      )

      await readAsSite(client)
      expect(
        sources(await listItems(client, 'redirects', { published: true })),
      ).toEqual(['/live'])
      await expect(
        listItems(client, 'submissions', { published: true }),
      ).rejects.toMatchObject({ code: '42501' })
    })
  })

  test('reads live data with only content_read_published, the draft where nothing is published', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      await createItem(client, 'links', { label: 'Home' })
      const live = await createItem(client, 'redirects', redirect('/live'))
      await withOwner(client, () =>
        client.query('select app_private.set_collection_items_live($1, true)', [
          [live.id],
        ]),
      )
      await client.query(
        'select app_public.update_collection_item($1, $2::jsonb, 1)',
        [live.id, JSON.stringify(redirect('/draft'))],
      )

      await readAsSite(client)
      const { rows } = await client.query(
        `select app_public.collection_item_live_data(i) as live
         from app_public.collection_items($1, true) i`,
        ['links'],
      )
      expect(rows).toEqual([{ live: { label: 'Home' } }])
      const { rows: redirectRows } = await client.query(
        `select app_public.collection_item_live_data(i) ->> 'source' as source
         from app_public.collection_items($1, true) i`,
        ['redirects'],
      )
      expect(redirectRows).toEqual([{ source: '/live' }])
    })
  })

  test('a token that writes without reading gets no live data back from a write', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const { id } = await createItem(client, 'submissions', {
        email: 'someone@example.com',
      })
      await deleteItem(client, id)
      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read_published content_write', true)`,
      )
      const { rows } = await client.query<{ id: string; live: unknown }>(
        `select (i).id, app_public.collection_item_live_data(i) as live
         from app_public.restore_collection_item($1, 2) i`,
        [id],
      )
      expect(rows).toEqual([{ id, live: null }])
    })
  })

  test('reads only the named top-level fields', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const item = await createItem(client, 'redirects', redirect('/a'))
      await withOwner(client, () =>
        client.query('select app_private.set_collection_items_live($1, true)', [
          [item.id],
        ]),
      )
      const { rows } = await client.query(
        `select app_public.collection_item_live_data(i, array['source']) as live,
           app_public.collection_item_draft_data(i, array['source', 'missing']) as draft
         from app_public.collection_items($1, false) i`,
        ['redirects'],
      )
      expect(rows).toEqual([
        { live: { source: '/a' }, draft: { source: '/a' } },
      ])
    })
  })

  test('filters by item id', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const [a, b, c] = [
        await createItem(client, 'redirects', redirect('/a')),
        await createItem(client, 'redirects', redirect('/b')),
        await createItem(client, 'redirects', redirect('/c')),
      ]
      const byIds = (filter: object) =>
        listItems(client, 'redirects', { filter }).then(sources)

      expect(await byIds({ $id: { in: [c!.id, a!.id] } })).toEqual(['/a', '/c'])
      expect(await byIds({ $id: b!.id, permanent: false })).toEqual(['/b'])
      expect(
        await byIds({
          $id: {
            in: [...Array.from({ length: 499 }, () => randomUUID()), b!.id],
          },
        }),
      ).toEqual(['/b'])
    })
  })

  test('filters and sorts by item timestamps, never-published drafts without a publish time', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const [a, b, c] = [
        await createItem(client, 'redirects', redirect('/a')),
        await createItem(client, 'redirects', redirect('/b')),
        await createItem(client, 'redirects', redirect('/c')),
      ]
      await withOwner(client, async () => {
        await client.query(
          'select app_private.set_collection_items_live($1, true)',
          [[a!.id, b!.id]],
        )
        await client.query(
          `update app_public.collection_item i
           set created_at = t.at, updated_at = t.at + interval '1 day',
             published_at = case when i.published_data is not null then t.at + interval '2 days' end
           from (values ($1::uuid, '2026-01-01'::timestamptz), ($2, '2026-02-01'), ($3, '2026-03-01')) as t(id, at)
           where i.id = t.id`,
          [a!.id, b!.id, c!.id],
        )
      })
      const list = (options: Parameters<typeof listItems>[2]) =>
        listItems(client, 'redirects', options).then(sources)

      expect(
        await list({ filter: { $createdAt: { gte: '2026-02-01' } } }),
      ).toEqual(['/b', '/c'])
      expect(
        await list({ filter: { $updatedAt: { lt: '2026-02-02' } } }),
      ).toEqual(['/a'])
      expect(
        await list({
          published: true,
          filter: { $publishedAt: { gt: '2026-01-15' } },
        }),
      ).toEqual(['/b'])
      expect(await list({ sort: '$publishedAt' })).toEqual(['/a', '/b', '/c'])
      expect(await list({ sort: '$publishedAt', desc: true })).toEqual([
        '/c',
        '/b',
        '/a',
      ])
      expect(await list({ sort: '$publishedAt', after: a!.id })).toEqual([
        '/b',
        '/c',
      ])
      expect(
        await list({ published: true, sort: '$publishedAt', desc: true }),
      ).toEqual(['/b', '/a'])
    })
  })

  test('refuses publish times in a collection without a publish flow', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      await expect(
        listItems(client, 'submissions', { sort: '$publishedAt' }),
      ).rejects.toMatchObject({ code: 'BL013' })
    })
  })

  test('filters drafts by their publish status, live items and collections without a publish flow by none', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const [a, b] = [
        await createItem(client, 'redirects', redirect('/a')),
        await createItem(client, 'redirects', redirect('/b')),
        await createItem(client, 'redirects', redirect('/c')),
      ]
      await withOwner(client, () =>
        client.query('select app_private.set_collection_items_live($1, true)', [
          [a.id, b.id],
        ]),
      )
      await updateItem(client, b.id, redirect('/b2'))
      const list = (filter: object, published = false) =>
        listItems(client, 'redirects', { filter, published }).then(sources)

      expect(await list({ $status: 'published' })).toEqual(['/a'])
      expect(await list({ $status: { in: ['draft', 'changed'] } })).toEqual([
        '/b2',
        '/c',
      ])
      expect(await list({ $status: { ne: 'draft' } })).toEqual(['/a', '/b2'])
      expect(await list({ $status: { notIn: ['published'] } })).toEqual([
        '/b2',
        '/c',
      ])
      expect(
        await list({ $status: { in: ['draft', 'changed'], ne: 'changed' } }),
      ).toEqual(['/c'])
      expect(await list({ $status: { in: ['draft'], ne: 'draft' } })).toEqual(
        [],
      )
      expect(await list({ $not: { $status: 'draft' } })).toEqual(['/a', '/b2'])
      expect(
        await list({ $or: [{ $status: 'changed' }, { source: '/c' }] }),
      ).toEqual(['/b2', '/c'])
      expect(
        await countItems(client, 'redirects', { $status: 'changed' }),
      ).toBe(1)
      for (const refused of [
        () => list({ $status: 'published' }, true),
        () => list({ $status: { exists: true } }),
        () => list({ $status: 'live' }),
        () => list({ $status: { ne: 'publshed' } }),
        () => list({ $status: { in: ['draft', 7] } }),
        () => list({ $status: { in: [] } }),
        () => list({ $status: { ne: ['draft'] } }),
        () => list({ $status: {} }),
        () => list({ $status: { gt: 'draft' } }),
        () =>
          listItems(client, 'submissions', { filter: { $status: 'draft' } }),
      ]) {
        expect(await refusal(client, refused)).toMatchObject({ code: 'BL013' })
      }
    })
  })

  test('names every problem of a refused filter and sort', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      await expect(
        listItems(client, 'redirects', {
          filter: { $id: 'x', hits: 'many', nope: 1, source: { like: '/a' } },
          sort: 'tags',
        }),
      ).rejects.toMatchObject({
        code: 'BL013',
        message:
          'Value "x" does not fit field $id; Value "many" does not fit field hits; Field nope is not indexed; Condition like does not apply to field source; Field tags cannot be sorted by',
      })
    })
  })

  test('pages by offset like by cursor, also through items without a value', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      for (const [source, hits] of [
        ['/a', 3],
        ['/b', null],
        ['/c', 1],
        ['/d', null],
        ['/e', 2],
      ] as const) {
        await createItem(client, 'redirects', redirect(source, { hits }))
      }
      for (const sort of ['$id', 'hits']) {
        for (const desc of [false, true]) {
          const all = sources(
            await listItems(client, 'redirects', { sort, desc }),
          )
          const pages = []
          for (const offset of [0, 2, 4]) {
            pages.push(
              ...sources(
                await listItems(client, 'redirects', {
                  sort,
                  desc,
                  first: 2,
                  offset,
                }),
              ),
            )
          }
          expect(pages).toEqual(all)
        }
      }
    })
  })

  test.each([
    { offset: 1, withCursor: true },
    { offset: 10_001, withCursor: false },
  ])(
    'refuses offset $offset (with a cursor: $withCursor)',
    async ({ offset, withCursor }) => {
      await withRootDb(async (client) => {
        await begin(client)
        const item = await createItem(client, 'redirects', redirect('/a'))
        await expect(
          listItems(client, 'redirects', {
            offset,
            ...(withCursor && { after: item.id }),
          }),
        ).rejects.toMatchObject({ code: 'BL013' })
      })
    },
  )

  test('filters, sorts and pages by indexed values, single-valued fields without a value last', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      await client.query(
        'select app_private.write_collection_items($1, $2::jsonb)',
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

      const first = await listItems(client, 'redirects', {
        sort: 'hits',
        first: 2,
      })
      expect(sources(first)).toEqual(['/a', '/b'])
      const second = await listItems(client, 'redirects', {
        sort: 'hits',
        first: 2,
        after: first[1]!.id,
      })
      expect(sources(second)).toEqual(['/c', '/e'])
      expect(
        sources(
          await listItems(client, 'redirects', {
            sort: 'hits',
            after: second[1]!.id,
          }),
        ),
      ).toEqual(['/n'])
      expect(
        sources(
          await listItems(client, 'redirects', {
            sort: 'hits',
            desc: true,
            first: 2,
          }),
        ),
      ).toEqual(['/n', '/e'])

      expect(
        sources(
          await listItems(client, 'redirects', {
            filter: { permanent: true },
            sort: 'source',
          }),
        ),
      ).toEqual(['/b', '/c'])
      expect(
        sources(
          await listItems(client, 'redirects', {
            filter: { hits: { gte: 2, lt: 5 } },
            sort: 'hits',
          }),
        ),
      ).toEqual(['/b', '/c'])
      expect(
        sources(
          await listItems(client, 'redirects', {
            filter: { tags: 'x' },
            sort: 'source',
          }),
        ),
      ).toEqual(['/a', '/c'])
      expect(
        sources(
          await listItems(client, 'redirects', {
            filter: { since: { lt: '2026-01-01' } },
          }),
        ),
      ).toEqual(['/c'])
      expect(
        sources(
          await listItems(client, 'redirects', {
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

  test('matches items without a value through a null filter, also when sorting by that field', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      for (const [source, hits] of [
        ['/a', 1],
        ['/b', null],
        ['/c', null],
        ['/d', 2],
      ] as const) {
        await createItem(client, 'redirects', redirect(source, { hits }))
      }
      const empty = (sort: string) =>
        listItems(client, 'redirects', { filter: { hits: null }, sort }).then(
          sources,
        )
      expect(await empty('source')).toEqual(['/b', '/c'])
      expect(await empty('hits')).toEqual(['/b', '/c'])
    })
  })

  test('negates single values and lists, items without a value included, and combines conditions with $or and $not', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      for (const [source, extra] of [
        ['/a', { hits: 1, tags: ['x', 'y'] }],
        ['/b', { hits: 2, tags: ['x'], permanent: true }],
        ['/c', { tags: [] }],
        ['/d', { hits: 3, tags: ['y', 'z'], permanent: true }],
      ] as const) {
        await createItem(client, 'redirects', redirect(source, extra))
      }
      const matches = (filter: object, options = {}) =>
        listItems(client, 'redirects', { filter, ...options }).then(sources)

      expect(await matches({ hits: { ne: 2 } })).toEqual(['/a', '/c', '/d'])
      expect(await matches({ hits: { notIn: [1, 3] } })).toEqual(['/b', '/c'])
      expect(await matches({ hits: { exists: true } })).toEqual([
        '/a',
        '/b',
        '/d',
      ])
      expect(await matches({ hits: { exists: false } })).toEqual(['/c'])
      expect(await matches({ tags: { ne: 'x' } })).toEqual(['/c', '/d'])
      expect(await matches({ tags: { notIn: ['x', 'z'] } })).toEqual(['/c'])
      expect(await matches({ tags: { all: ['x', 'y'] } })).toEqual(['/a'])
      expect(await matches({ tags: { exists: false } })).toEqual(['/c'])
      expect(
        await matches({ $or: [{ permanent: true }, { hits: 1 }] }),
      ).toEqual(['/a', '/b', '/d'])
      expect(await matches({ $not: { tags: 'x' } })).toEqual(['/c', '/d'])
      expect(
        await matches(
          { $or: [{ permanent: true }, { tags: 'x' }] },
          { sort: 'hits', first: 1, offset: 1 },
        ),
      ).toEqual(['/b'])
      expect(await matches({ hits: { ne: 2 } }, { sort: 'hits' })).toEqual([
        '/a',
        '/d',
        '/c',
      ])
      expect(
        await matches({ hits: { ne: 2 } }, { sort: 'hits', desc: true }),
      ).toEqual(['/c', '/d', '/a'])
      expect(
        await matches({ $not: { hits: { lt: 2 } } }, { sort: 'hits' }),
      ).toEqual(['/b', '/d', '/c'])
      expect(
        await matches(
          { $not: { hits: { lt: 2 } } },
          { sort: 'hits', desc: true },
        ),
      ).toEqual(['/c', '/d', '/b'])

      const count = (filter: object) => countItems(client, 'redirects', filter)
      for (const condition of [
        { hits: { gte: 2 } },
        { hits: { ne: 2 } },
        { tags: 'y' },
        { tags: { notIn: ['z'] } },
        { permanent: true, hits: { lt: 3 } },
      ]) {
        expect(
          (await count(condition)) + (await count({ $not: condition })),
        ).toBe(4)
      }
    })
  })

  test.each<[object, { sort?: string }?]>([
    [{ $or: [{ $or: [{ hits: 1 }, { hits: 2 }] }, { hits: 3 }] }],
    [{ $or: [{ hits: 1 }] }],
    [{ hits: { all: [1, 2] } }],
    [{ tags: {} }],
    [{ $not: { tags: {} } }],
    [
      {
        $or: Array.from({ length: 4 }, (_, branch) =>
          Object.fromEntries(
            ['hits', 'permanent', 'since', 'tags', 'source'].map((key) => [
              key,
              { exists: branch % 2 === 0 },
            ]),
          ),
        ),
      },
    ],
    [
      {
        ...Object.fromEntries(
          ['hits', 'permanent', 'since', 'tags', 'source', 'cta.label'].map(
            (key) => [key, { exists: true }],
          ),
        ),
        $createdAt: { gte: '2000-01-01' },
        $updatedAt: { gte: '2000-01-01' },
        $publishedAt: { exists: false },
      },
      { sort: 'hits' },
    ],
  ])('refuses the filter %j', async (filter, options = {}) => {
    await withRootDb(async (client) => {
      await begin(client)
      await expect(
        listItems(client, 'redirects', { filter, ...options }),
      ).rejects.toMatchObject({ code: 'BL013' })
    })
  })

  test('finds the matches of a field-sorted page beyond the first thousand values', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      await client.query(
        'select app_private.write_collection_items($1, $2::jsonb)',
        [
          'redirects',
          JSON.stringify(
            Array.from({ length: 1200 }, (_, hits) =>
              redirect(`/r${hits}`, { hits, permanent: hits >= 1150 }),
            ),
          ),
        ],
      )
      const page = (options: Parameters<typeof listItems>[2]) =>
        listItems(client, 'redirects', {
          filter: { permanent: true },
          sort: 'hits',
          ...options,
        }).then((rows) => rows.map((row) => Number(row.data['hits'])))

      expect(await page({ first: 3 })).toEqual([1150, 1151, 1152])
      expect(await page({ first: 3, offset: 47 })).toEqual([1197, 1198, 1199])
      expect(await page({ first: 3, desc: true })).toEqual([1199, 1198, 1197])
      expect(await page({ first: 3, sort: 'since' })).toEqual([
        1150, 1151, 1152,
      ])

      const [early] = await listItems(client, 'redirects', {
        filter: { source: '/r10' },
      })
      expect(await page({ first: 3, after: early!.id })).toEqual([
        1150, 1151, 1152,
      ])

      const spread = [
        ...Array.from({ length: 12 }, (_, hundred) => hundred * 100),
        ...Array.from({ length: 50 }, (_, last) => 1150 + last),
      ]
      expect(
        await page({
          filter: { source: { in: spread.map((hits) => `/r${hits}`) } },
        }),
      ).toEqual(spread.slice(0, 50))
    })
  })

  test('ignores a cursor naming an item of another collection', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const foreign = await createItem(client, 'links', { label: 'Home' })
      await createItem(client, 'redirects', redirect('/a'))
      expect(
        await listItems(client, 'redirects', { after: foreign.id }),
      ).toEqual([])
    })
  })

  test('refuses a filter on a field the collection does not index', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      await expect(
        listItems(client, 'redirects', { filter: { target: '/new' } }),
      ).rejects.toMatchObject({ code: 'BL013' })
    })
  })

  test('finds items by their searchable fields, ranking the title first', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      await createItem(client, 'faqs', {
        question: 'Shipping times',
        answer: { type: 'doc' },
      })
      await createItem(client, 'faqs', {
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

      const found = await listItems(client, 'faqs', { search: 'shipping' })
      expect(found.map((row) => row.data['question'])).toEqual([
        'Shipping times',
        'Returns',
      ])
    })
  })

  test('reads the draft order key, and with pPublished the live one until a move is published', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const answer = { type: 'doc' }
      const one = await createItem(client, 'faqs', { question: 'One', answer })
      const two = await createItem(client, 'faqs', { question: 'Two', answer })
      await withOwner(client, () =>
        client.query(
          'select app_private.set_collection_items_live($1::uuid[], true)',
          [[one!.id, two!.id]],
        ),
      )
      const moved = orderIndexBetween(null, one!.order_index)
      await client.query(
        'select * from app_public.move_collection_item($1, $2)',
        [two!.id, moved],
      )

      const { rows } = await client.query<{ draft: string; live: string }>(
        `select app_public.collection_item_order_key(i) as draft,
                app_public.collection_item_order_key(i, true) as live
           from app_public.collection_item i where i.id = $1`,
        [two!.id],
      )
      expect(rows[0]).toEqual({ draft: moved, live: two!.order_index })
    })
  })

  test('keeps sortable items in their fractional order', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const [one, two, three] = [
        await createItem(client, 'faqs', {
          question: 'One',
          answer: { type: 'doc' },
        }),
        await createItem(client, 'faqs', {
          question: 'Two',
          answer: { type: 'doc' },
        }),
        await createItem(client, 'faqs', {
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
        (await listItems(client, 'faqs')).map((row) => row.data['question']),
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

  test('places a key another item holds right after that item', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const answer = { type: 'doc' }
      const one = await createItem(client, 'faqs', { question: 'One', answer })
      const two = await createItem(client, 'faqs', { question: 'Two', answer })
      const three = await createItem(client, 'faqs', {
        question: 'Three',
        answer,
      })
      const { rows } = await client.query<{ order_index: string }>(
        'select order_index from app_public.move_collection_item($1, $2)',
        [three!.id, one!.order_index],
      )
      expect(rows[0]!.order_index).toBe(
        orderIndexBetween(one!.order_index, two!.order_index),
      )
      expect(
        (await listItems(client, 'faqs')).map((row) => row.data['question']),
      ).toEqual(['One', 'Three', 'Two'])
    })
  })

  test('rejects order keys without a valid head', async () => {
    await withRootDb(async (client) => {
      const { rows } = await client.query<{ valid: boolean | null }>(
        'select app_private.is_order_key(key) as valid from unnest($1::text[]) as key',
        [['5x', '0', '-a0']],
      )
      expect(rows.map((row) => row.valid)).toEqual([false, false, false])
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

  test('places order keys between exactly like the client library', async () => {
    await withRootDb(async (client) => {
      const keys = ['Zz', 'a0', 'a0V', 'a1', 'azz', 'b00V', 'bzz']
      for (let step = 0; step < 300; step += 1) {
        keys.splice(1, 0, orderIndexBetween(keys[0]!, keys[1]!))
      }
      const pairs = keys
        .slice(0, -1)
        .map((key, index) => [key, keys[index + 1]!])
      const { rows } = await client.query<{ key: string }>(
        'select app_private.order_key_between(a, b) as key from unnest($1::text[], $2::text[]) with ordinality as p(a, b, n) order by n',
        [pairs.map(([a]) => a), pairs.map(([, b]) => b)],
      )
      expect(rows.map((row) => row.key)).toEqual(
        pairs.map(([a, b]) => orderIndexBetween(a!, b!)),
      )
    })
  })

  test('places order keys before exactly like the client library', async () => {
    await withRootDb(async (client) => {
      const smallestInteger = `A${'0'.repeat(26)}`
      const keys = [
        'a0V',
        'a1V',
        'b00V',
        'Zz1',
        'Yzz8',
        `${smallestInteger}V`,
        `${smallestInteger}1`,
        'a1',
        'a0',
        'b00',
        'c000',
        'Zz',
        'Z0',
        'Y00',
        `B${'0'.repeat(25)}`,
        `A${'0'.repeat(25)}1`,
      ]
      for (const start of ['a0', `${smallestInteger}1`]) {
        let key = start
        for (let step = 0; step < 150; step += 1) {
          key = orderIndexBetween(null, key)
          keys.push(key)
        }
      }
      const { rows } = await client.query<{ previous: string }>(
        'select app_private.order_key_between(null, key) as previous from unnest($1::text[]) with ordinality as k(key, n) order by n',
        [keys],
      )
      expect(rows.map((row) => row.previous)).toEqual(
        keys.map((after) => orderIndexBetween(null, after)),
      )
    })
  })

  test('reindexes items when a field becomes unique, keeping values already taken twice', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      for (const message of ['Hi', 'Again']) {
        await createItem(client, 'submissions', {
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
          collections: [redirects, indexed, faqs, links],
        }),
      ).toBe(1)
      await withOwner(client, () =>
        client.query(
          `select app_private.reindex_collection_batch(id, null, 100), app_private.finish_collection_reindex(id)
           from app_public.collection where name = 'submissions'`,
        ),
      )

      const found = await listItems(client, 'submissions', {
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
        createItem(client, 'submissions', {
          email: 'a@example.com',
          message: 'Hi',
          form: 'contact',
        }),
      ).rejects.toMatchObject({ code: 'BL012' })
    })
  })
})

describe('collection races', () => {
  const queue = defineCollection({
    name: 'race-queue',
    titleField: 'name',
    sortable: true,
    fields: z.object({ name: field.string() }),
  })

  test('gives items appended at once to a sortable collection different order keys', async () => {
    await committed((client) => syncIndexSpec(client, { collections: [queue] }))
    const ids: string[] = []
    const append = async (client: PoolClient, name: string) => {
      ids.push((await createItem(client, 'race-queue', { name })).id)
    }
    try {
      const error = await race(
        (client) => append(client, 'First'),
        (client) => append(client, 'Second'),
      )
      expect(error).toBeNull()
      await using owner = await openOwnerClient()
      const { rows } = await owner.client.query<{ order_index: string }>(
        'select order_index from app_public.collection_item where id = any ($1::uuid[])',
        [ids],
      )
      expect(new Set(rows.map((row) => row.order_index)).size).toBe(2)
    } finally {
      await dropItems(ids)
      await dropCollection('race-queue')
    }
  })
})
