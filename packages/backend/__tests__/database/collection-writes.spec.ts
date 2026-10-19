import type { PoolClient } from 'pg'

import { defineCollection } from '@rblocks/core/schema'
import { describe, expect, test } from 'vitest'

import {
  begin as beginTopics,
  create,
  expectCanonical,
  paths,
  topic,
} from '../helpers/collection-trees.js'
import {
  createItem,
  deleteItem,
  listItems,
  redirect,
  redirects,
  refusal,
  sources,
  submissions,
} from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import { withOwner } from '../helpers/pg-session.js'
import { withPublisher } from '../helpers/publish.js'
import { committed, dropCollection, dropItems, race } from '../helpers/races.js'

async function begin(client: PoolClient) {
  await syncIndexSpec(client, { collections: [redirects, submissions] })
}

const beginPatch = (
  client: PoolClient,
  collection: string,
  id: string,
  revision: number | null = null,
) =>
  client.query<{ data: { source: string } }>(
    'select app_private.begin_collection_patch($1, $2, $3) as data',
    [collection, id, revision],
  )

async function holders(
  client: PoolClient,
  key: string,
  items: object[],
  collection = 'redirects',
) {
  const { rows } = await client.query<{
    key: string | null
    id: string | null
  }>(
    'select key, id from app_private.begin_collection_items($1, $2, $3::jsonb)',
    [collection, key, JSON.stringify(items)],
  )
  return rows
}

async function write(
  client: PoolClient,
  collection: string,
  creates: object[],
  updates: object[] = [],
) {
  const { rows } = await client.query<{ created: string[]; changed: string[] }>(
    'select * from app_private.write_collection_items($1, $2::jsonb, $3::jsonb)',
    [collection, JSON.stringify(creates), JSON.stringify(updates)],
  )
  return rows[0]!
}

const goLive = (client: PoolClient, ids: string[]) =>
  withOwner(client, () =>
    client.query('select app_private.set_collection_items_live($1, true)', [
      ids,
    ]),
  )

describe('collection patches', () => {
  test('return the locked draft and refuse stale, foreign and deleted items', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const item = await createItem(client, 'redirects', redirect('/a'))

      expect((await beginPatch(client, 'redirects', item.id, 1)).rows).toEqual([
        { data: redirect('/a') },
      ])
      expect(
        await refusal(client, () =>
          beginPatch(client, 'redirects', item.id, 2),
        ),
      ).toMatchObject({ code: 'BL011', detail: '{"revision" : 1}' })
      expect(
        await refusal(client, () => beginPatch(client, 'submissions', item.id)),
      ).toMatchObject({ code: 'BL023' })

      await deleteItem(client, item.id)
      const deleted = await refusal(client, () =>
        beginPatch(client, 'redirects', item.id),
      )
      expect(deleted.code).toBe('BL022')
      expect(JSON.parse(deleted.detail)).toEqual([
        { itemId: item.id, title: '/a', index: 0 },
      ])
    })
  })
})

describe('upsert holders', () => {
  test('find the item holding a key in its draft or only in its live data', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const draft = await createItem(client, 'redirects', redirect('/draft'))
      const live = await createItem(client, 'redirects', redirect('/live'))
      await goLive(client, [live.id])
      await client.query(
        'select app_public.update_collection_item($1, $2::jsonb, 1)',
        [live.id, JSON.stringify(redirect('/renamed'))],
      )

      expect(
        await holders(client, 'source', [
          redirect('/draft'),
          redirect('/live'),
          redirect('/new'),
          { target: '/x' },
        ]),
      ).toEqual([
        { key: '/draft', id: draft.id },
        { key: '/live', id: live.id },
        { key: '/new', id: null },
        { key: null, id: null },
      ])
    })
  })

  test('refuse keys a deleted live item holds and release those of deleted drafts', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const live = await createItem(client, 'redirects', redirect('/live'))
      const draft = await createItem(client, 'redirects', redirect('/draft'))
      await goLive(client, [live.id])
      await deleteItem(client, live.id)
      await deleteItem(client, draft.id)

      expect(await holders(client, 'source', [redirect('/draft')])).toEqual([
        { key: '/draft', id: null },
      ])
      const error = await refusal(client, () =>
        holders(client, 'source', [redirect('/draft'), redirect('/live')]),
      )
      expect(error.code).toBe('BL022')
      expect(JSON.parse(error.detail)).toEqual([
        { itemId: live.id, title: '/live', index: 1 },
      ])
    })
  })

  test('take only unique fields as the key', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      for (const key of ['permanent', 'target']) {
        expect(
          (await refusal(client, () => holders(client, key, [redirect('/a')])))
            .code,
        ).toBe('BL013')
      }
    })
  })
})

describe('batch writes', () => {
  test('create and update in one call, indexing and queueing both and keeping unchanged items', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const kept = await createItem(client, 'redirects', redirect('/kept'))
      const moved = await createItem(client, 'redirects', redirect('/moved'))

      const written = await write(
        client,
        'redirects',
        [redirect('/b'), redirect('/a')],
        [
          { id: kept.id, data: redirect('/kept') },
          { id: moved.id, data: redirect('/renamed') },
        ],
      )
      expect(written.changed).toEqual([moved.id])
      const created = await listItems(client, 'redirects', {
        filter: { source: { in: ['/a', '/b'] } },
        sort: 'source',
      })
      expect(created.map((item) => item.id)).toEqual(
        written.created.toReversed(),
      )
      expect(
        sources(
          await listItems(client, 'redirects', {
            filter: { source: '/renamed' },
          }),
        ),
      ).toEqual(['/renamed'])

      const { rows } = await client.query<{
        target_id: string
        revision: number
      }>(
        `select po.target_id, i.revision
         from app_public.publish_operation po
         join app_public.collection_item i on i.id = po.target_id
         where po.tree = 'collection' and po.status = 'pending'
         order by i.data ->> 'source'`,
      )
      expect(rows).toEqual([
        { target_id: written.created[1], revision: 1 },
        { target_id: written.created[0], revision: 1 },
        { target_id: kept.id, revision: 1 },
        { target_id: moved.id, revision: 2 },
      ])
    })
  })

  test('refuse an update of another collection, of a deleted item or naming an item twice', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const item = await createItem(client, 'redirects', redirect('/a'))
      const other = await createItem(client, 'submissions', {
        email: 'a@example.com',
        message: 'Hi',
        form: 'contact',
      })
      const update = (...ids: string[]) =>
        write(
          client,
          'redirects',
          [],
          ids.map((id) => ({ id, data: redirect('/b') })),
        )

      expect((await refusal(client, () => update(other.id))).code).toBe('BL023')
      expect((await refusal(client, () => update(item.id, item.id))).code).toBe(
        'BL013',
      )
      await deleteItem(client, item.id)
      expect((await refusal(client, () => update(item.id))).code).toBe('BL022')
    })
  })

  test('reparent tree items, refusing cycles and refreshing slug paths', async () => {
    await withPublisher(async (client) => {
      await beginTopics(client)
      const islands = await create(client, topic('Islands'), 'a0')
      const crete = await create(client, topic('Crete', islands.id), 'a0')
      const cycle = await refusal(client, () =>
        write(
          client,
          'path-topics',
          [],
          [{ id: islands.id, data: topic('Islands', crete.id) }],
        ),
      )
      expect(cycle.code).toBe('BL017')
      expect(JSON.parse(cycle.detail)).toMatchObject({ reason: 'cycle' })

      await write(
        client,
        'path-topics',
        [],
        [
          { id: crete.id, data: { ...topic('Crete'), slug: 'kriti' } },
          { id: islands.id, data: { ...topic('Islands'), slug: 'isles' } },
        ],
      )
      expect(
        (await paths(client)).toSorted((a, b) => a.name.localeCompare(b.name)),
      ).toEqual([
        { name: 'Crete', depth: 1, slug_path: 'kriti' },
        { name: 'Islands', depth: 1, slug_path: 'isles' },
      ])
      await expectCanonical(client)
    })
  })

  test('audit updates of collections without a publish flow', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const message = (text: string) => ({
        email: 'a@example.com',
        message: text,
        form: 'contact',
      })
      const item = await createItem(client, 'submissions', message('Hi'))
      await write(
        client,
        'submissions',
        [message('New')],
        [{ id: item.id, data: message('Hello') }],
      )
      const { rows } = await withOwner(client, () =>
        client.query<{ action: string; entity_id: string }>(
          `select action, entity_id from app_public.audit_log
           where entity_type = 'collection_item' order by id`,
        ),
      )
      expect(rows.map((row) => row.action)).toEqual([
        'COLLECTION_ITEM_CREATED',
        'COLLECTION_ITEM_CREATED',
        'COLLECTION_ITEM_UPDATED',
      ])
      expect(rows[2]!.entity_id).toBe(item.id)
    })
  })
})

describe('concurrent upserts', () => {
  const raced = defineCollection({ ...redirects, name: 'race-redirects' })

  test('serialize on the key, so the second one finds the first one’s item', async () => {
    await committed((client) => syncIndexSpec(client, { collections: [raced] }))
    const ids: string[] = []
    const upsert = async (client: PoolClient) => {
      const found = await holders(
        client,
        'source',
        [redirect('/raced')],
        raced.name,
      )
      const written = await write(
        client,
        raced.name,
        found[0]!.id ? [] : [redirect('/raced')],
        found[0]!.id
          ? [{ id: found[0]!.id, data: redirect('/raced', { hits: 2 }) }]
          : [],
      )
      ids.push(...written.created)
    }
    try {
      expect(await race(upsert, upsert)).toBeNull()
      expect(ids).toHaveLength(1)
    } finally {
      await dropItems(ids)
      await dropCollection(raced.name)
    }
  })
})
