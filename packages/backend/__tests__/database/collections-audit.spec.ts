import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { becomeAdmin } from '../helpers/admin.js'
import { create, topic, topics } from '../helpers/collection-trees.js'
import {
  createItem,
  deleteItem,
  redirect,
  redirects,
  restoreItem,
  submissions,
  updateItem,
} from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import { withOwner } from '../helpers/pg-session.js'
import { withPublisher } from '../helpers/publish.js'

const submission = (message: string) => ({
  email: 'a@example.com',
  message,
  form: 'contact',
})

async function begin(client: PoolClient) {
  await syncIndexSpec(client, {
    collections: [redirects, submissions, topics],
  })
}

async function audited(client: PoolClient) {
  const { rows } = await withOwner(client, () =>
    client.query<{
      action: string
      title: string | null
      collection_name: string
    }>(
      `select l.action, d.title, d.collection_name
     from app_public.audit_log l
     join app_public.audit_collection_item_detail d on d.audit_id = l.id
     where l.entity_type = 'collection_item'
     order by l.id`,
    ),
  )
  return rows.map((row) => `${row.action} ${row.collection_name}/${row.title}`)
}

describe('collection item audit', () => {
  test('records created items, one row per imported item', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      await createItem(client, 'redirects', redirect('/a'))
      await client.query(
        `select app_public.import_collection_items('redirects', $1::jsonb)`,
        [JSON.stringify([redirect('/b'), redirect('/c')])],
      )

      expect(await audited(client)).toEqual([
        'COLLECTION_ITEM_CREATED redirects//a',
        'COLLECTION_ITEM_CREATED redirects//b',
        'COLLECTION_ITEM_CREATED redirects//c',
      ])
    })
  })

  test('records a deleted or restored subtree once, at its root', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const parent = await create(client, topic('Islands'), 'a0')
      await create(client, topic('Crete', parent.id), 'a0')
      await deleteItem(client, parent.id)
      await restoreItem(client, parent.id)

      expect((await audited(client)).slice(2)).toEqual([
        'COLLECTION_ITEM_DELETED path-topics/Islands',
        'COLLECTION_ITEM_RESTORED path-topics/Islands',
      ])
    })
  })

  test('records moves and permanent deletions by a user', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const moved = await create(client, topic('Moved'), 'a0')
      await create(client, topic('Other'), 'a1')
      await client.query('select app_public.move_collection_item($1, $2)', [
        moved.id,
        'a2',
      ])
      await deleteItem(client, moved.id)
      await client.query(
        `select app_public.purge_collection_item($1, revision)
         from app_public.collection_item where id = $1`,
        [moved.id],
      )

      expect((await audited(client)).slice(2)).toEqual([
        'COLLECTION_ITEM_MOVED path-topics/Moved',
        'COLLECTION_ITEM_DELETED path-topics/Moved',
        'COLLECTION_ITEM_PURGED path-topics/Moved',
      ])
    })
  })

  test('records saved edits only in collections without a publish flow', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const published = await createItem(client, 'redirects', redirect('/a'))
      const unpublished = await createItem(
        client,
        'submissions',
        submission('Hi'),
      )
      await updateItem(client, published.id, redirect('/b'))
      await updateItem(client, unpublished.id, submission('Hello'))

      expect((await audited(client)).slice(2)).toEqual([
        'COLLECTION_ITEM_UPDATED submissions/a@example.com',
      ])
    })
  })

  test('shows up on the timeline', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const item = await createItem(client, 'redirects', redirect('/a'))
      await deleteItem(client, item.id)
      await restoreItem(client, item.id)
      await becomeAdmin(client)

      const { rows } = await client.query(
        `select action, target_kind, name, summary
         from app_public.audit_events(p_target_id => $1) order by occurred_at, id`,
        [item.id],
      )
      expect(rows).toEqual(
        ['created', 'deleted', 'restored'].map((action) => ({
          action,
          target_kind: 'collection_item',
          name: '/a',
          summary: { collection: 'redirects' },
        })),
      )
    })
  })
})
