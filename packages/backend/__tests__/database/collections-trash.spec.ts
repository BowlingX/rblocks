import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import {
  createItem,
  rejectionOf,
  type Item,
  redirect,
  redirects,
} from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import { becomeUser, withOwner, withRootDb } from '../helpers/pg-session.js'

async function begin(client: PoolClient) {
  await becomeUser(client)
  await syncIndexSpec(client, { collections: [redirects] })
}

async function remove(client: PoolClient, item: Item) {
  const { rows } = await client.query<Item>(
    'select * from app_public.delete_collection_item($1, $2)',
    [item.id, item.revision],
  )
  return rows[0]!
}

const restore = (client: PoolClient, item: Item, data?: object) =>
  client.query<Item>(
    'select * from app_public.restore_collection_item($1, $2, $3::jsonb)',
    [item.id, item.revision, data ? JSON.stringify(data) : null],
  )

describe('collection trash', () => {
  test('lists deleted items newest first with who deleted them', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const first = await remove(
        client,
        await createItem(client, 'redirects', redirect('/a')),
      )
      const second = await remove(
        client,
        await createItem(client, 'redirects', redirect('/b')),
      )
      await createItem(client, 'redirects', redirect('/c'))
      const { rows } = await client.query<{ id: string; deleted_by: string }>(
        `select id, deleted_by from app_public.deleted_collection_items('redirects')`,
      )
      expect(rows.map((row) => row.id)).toEqual([second.id, first.id])
      expect(rows[0]!.deleted_by).toEqual(expect.any(String))
    })
  })

  test('reports the item that took a unique value of a deleted item', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const deleted = await remove(
        client,
        await createItem(client, 'redirects', redirect('/a')),
      )
      const taker = await createItem(client, 'redirects', redirect('/a'))
      const error = await rejectionOf(restore(client, deleted))
      expect(error.code).toBe('BL015')
      expect(JSON.parse(error.detail)).toEqual([
        {
          itemId: deleted.id,
          field: 'source',
          value: '/a',
          ref: false,
          holderId: taker.id,
          holderTitle: '/a',
        },
      ])
    })
  })

  test('restores with replacement values for taken unique fields', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const deleted = await remove(
        client,
        await createItem(client, 'redirects', redirect('/a')),
      )
      await createItem(client, 'redirects', redirect('/a'))
      const { rows } = await restore(client, deleted, redirect('/a-2'))
      expect(rows[0]).toMatchObject({
        deleted_at: null,
        data: redirect('/a-2'),
      })
    })
  })

  test('deletes a deleted item permanently unless it is live', async () => {
    await withRootDb(async (client) => {
      await begin(client)
      const draft = await remove(
        client,
        await createItem(client, 'redirects', redirect('/a')),
      )
      await client.query('select app_public.purge_collection_item($1, $2)', [
        draft.id,
        draft.revision,
      ])
      const { rows } = await client.query(
        'select 1 from app_public.collection_item where id = $1',
        [draft.id],
      )
      expect(rows).toEqual([])

      const live = await createItem(client, 'redirects', redirect('/b'))
      await withOwner(client, () =>
        client.query('select app_private.set_collection_items_live($1, true)', [
          [live.id],
        ]),
      )
      const deletedLive = await remove(client, live)
      await expect(
        client.query('select app_public.purge_collection_item($1, $2)', [
          deletedLive.id,
          deletedLive.revision,
        ]),
      ).rejects.toMatchObject({ code: 'BL016' })
    })
  })
})
