import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { becomeAdmin } from '../helpers/admin.js'
import { create, flat, publish, topic } from '../helpers/collection-trees.js'
import {
  createItem,
  type Item,
  listItems,
  redirect,
  redirects,
  sources,
  submissions,
  updateItem,
} from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import { becomeOwner } from '../helpers/pg-session.js'
import {
  applySubmitted,
  currentDraftId,
  submitAndApplyDraft,
  submitDraft,
  withPublisher,
} from '../helpers/publish.js'
import { nodeOps } from '../helpers/restore.js'

async function begin(client: PoolClient) {
  await syncIndexSpec(client, { collections: [redirects, submissions] })
}

async function item(client: PoolClient, id: string) {
  const { rows } = await client.query<Item>(
    'select * from app_public.collection_item where id = $1',
    [id],
  )
  return rows[0]
}

const pending = async (client: PoolClient, id: string) =>
  (await nodeOps(client, id))
    .filter((op) => op.status === 'pending')
    .map((op) => op.operation)

const setDeleted = async (client: PoolClient, id: string, deleted: boolean) =>
  client.query(
    `select app_public.${deleted ? 'delete' : 'restore'}_collection_item($1, $2)`,
    [id, (await item(client, id))!.revision],
  )

const liveSources = async (client: PoolClient) =>
  sources(await listItems(client, 'redirects', { published: true }))

async function collectionTargets(client: PoolClient, publishId: string) {
  const { rows } = await client.query(
    `select t.collection_names, t.collection_item_ids, t.bulk_collection_names
     from app_public.publish p, app_public.publish_affected_targets(p) t
     where p.id = $1`,
    [publishId],
  )
  return rows[0]
}

const submission = {
  email: 'a@example.com',
  message: 'Hi',
  form: 'contact',
}

describe('collection publishing', () => {
  test('queues one operation per item of a publishable collection only', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const created = await createItem(client, 'redirects', redirect('/a'))
      await client.query(
        'select app_public.update_collection_item($1, $2::jsonb, 1)',
        [created.id, JSON.stringify(redirect('/b'))],
      )
      const unpublishable = await createItem(client, 'submissions', submission)

      expect(await nodeOps(client, created.id)).toEqual([
        {
          operation: 'publish_content',
          status: 'pending',
          payload: { collection: 'redirects', title: '/b' },
        },
      ])
      expect(await nodeOps(client, unpublishable.id)).toEqual([])
    })
  })

  test('replaces pending operations as the draft changes', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const created = await createItem(client, 'redirects', redirect('/a'))
      await setDeleted(client, created.id, true)
      expect(await pending(client, created.id)).toEqual([])

      await setDeleted(client, created.id, false)
      await submitAndApplyDraft(client)
      await setDeleted(client, created.id, true)
      expect(await pending(client, created.id)).toEqual(['delete'])

      await setDeleted(client, created.id, false)
      expect(await pending(client, created.id)).toEqual([])

      await client.query(
        'select app_public.queue_collection_item_unpublish($1)',
        [created.id],
      )
      expect(await pending(client, created.id)).toEqual(['unpublish'])
    })
  })

  test('keeps a queued unpublish when the item moves', async () => {
    await withPublisher(async (client) => {
      await syncIndexSpec(client, { collections: [flat] })
      const moved = await create(client, topic('Moved'), 'a0')
      await publish(client)
      await client.query(
        'select app_public.queue_collection_item_unpublish($1)',
        [moved.id],
      )
      await client.query(`select app_public.move_collection_item($1, 'a1')`, [
        moved.id,
      ])
      expect(await pending(client, moved.id)).toEqual(['unpublish'])
    })
  })

  test('fails items whose draft changed after the publish was submitted', async () => {
    await withPublisher(async (client) => {
      await syncIndexSpec(client, { collections: [flat] })
      const edited = await create(client, topic('Edited'), 'a0')
      const moved = await create(client, topic('Moved'), 'a1')
      const publishId = await submitDraft(client)
      await updateItem(client, edited.id, topic('Renamed'))
      await client.query(`select app_public.move_collection_item($1, 'a2')`, [
        moved.id,
      ])
      await applySubmitted(client, publishId)

      const { rows } = await client.query(
        `select po.status, po.error_reason, i.published_data
         from app_public.publish_operation po
         join app_public.collection_item i on i.id = po.target_id
         where po.publish_id = $1`,
        [publishId],
      )
      const failed = {
        status: 'failed',
        error_reason: 'Changed after the publish was submitted',
        published_data: null,
      }
      expect(rows).toEqual([failed, failed])
    })
  })

  test('names the published items of a collection up to 1,000, and the collection above that', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      await client.query(
        `select app_public.import_collection_items('redirects', (
           select jsonb_agg(jsonb_build_object('source', '/' || n, 'target', '/new', 'permanent', false, 'tags', '[]'::jsonb))
           from generate_series(1, 1001) n
         ))`,
      )
      const { publishId } = await submitAndApplyDraft(client)
      expect(await collectionTargets(client, publishId)).toEqual({
        collection_names: ['redirects'],
        collection_item_ids: null,
        bulk_collection_names: ['redirects'],
      })
    })
  })

  test('applies publishes and takes deleted and unpublished items offline', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const deleted = await createItem(client, 'redirects', redirect('/a'))
      const unpublished = await createItem(client, 'redirects', redirect('/b'))
      await submitAndApplyDraft(client)
      expect(await item(client, deleted.id)).toMatchObject({
        status: 'published',
        published_data: redirect('/a'),
      })
      expect(await liveSources(client)).toEqual(['/a', '/b'])

      await setDeleted(client, deleted.id, true)
      await client.query(
        'select app_public.queue_collection_item_unpublish($1)',
        [unpublished.id],
      )
      const { publishId, auditId } = await submitAndApplyDraft(client, {
        audit: true,
      })
      expect(await liveSources(client)).toEqual([])

      expect(await collectionTargets(client, publishId)).toEqual({
        collection_names: ['redirects'],
        collection_item_ids: [deleted.id, unpublished.id].toSorted(),
        bulk_collection_names: null,
      })

      await becomeAdmin(client)
      const { rows: detail } = await client.query(
        `select applied_count, affected_docs, tree_changes->'delete' as deletes
         from app_public.audit_publish_detail where audit_id = $1`,
        [auditId],
      )
      expect(detail[0]).toEqual({
        applied_count: 2,
        affected_docs: [],
        deletes: [],
      })
      const { rows: events } = await client.query(
        `select action, name, summary from app_public.audit_events(p_target_kind => 'collection_item', p_publish_id => $1)
         order by action`,
        [publishId],
      )
      expect(events).toEqual([
        { action: 'deleted', name: '/a', summary: { collection: 'redirects' } },
        {
          action: 'unpublished',
          name: '/b',
          summary: { collection: 'redirects' },
        },
      ])
      const { rows: changes } = await client.query(
        `select operation, label from app_public.audit_publish_change
         where audit_id = $1 order by label`,
        [auditId],
      )
      expect(changes).toEqual([
        { operation: 'delete', label: '/a' },
        { operation: 'unpublish', label: '/b' },
      ])
    })
  })

  test('skips an operation whose item changed after the publish was submitted', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const created = await createItem(client, 'redirects', redirect('/a'))
      const publishId = await currentDraftId(client)
      await client.query('select app_public.submit_publish($1)', [publishId])
      await setDeleted(client, created.id, true)
      await client.query('select app_private.apply_collection_ops($1, 10)', [
        publishId,
      ])

      const { rows } = await client.query(
        'select status from app_public.publish_operation where publish_id = $1',
        [publishId],
      )
      expect(rows).toEqual([{ status: 'skipped' }])
      expect(await item(client, created.id)).toMatchObject({
        published_data: null,
      })
    })
  })

  test('applies operations in chunks of the given size', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      for (const source of ['/a', '/b', '/c']) {
        await createItem(client, 'redirects', redirect(source))
      }
      const publishId = await currentDraftId(client)
      await client.query('select app_public.submit_publish($1)', [publishId])

      const chunk = async () =>
        (
          await client.query(
            'select app_private.apply_collection_ops($1, 2) as taken',
            [publishId],
          )
        ).rows[0].taken
      expect(await chunk()).toBe(2)
      expect(await liveSources(client)).toHaveLength(2)
      expect(await chunk()).toBe(1)
      expect(await liveSources(client)).toEqual(['/a', '/b', '/c'])
    })
  })

  test('purges deleted items once they are offline and past retention', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const offline = await createItem(client, 'submissions', submission)
      const live = await createItem(client, 'redirects', redirect('/a'))
      await submitAndApplyDraft(client)
      await setDeleted(client, offline.id, true)
      await setDeleted(client, live.id, true)
      await becomeOwner(client)
      await client.query(
        `update app_public.collection_item set deleted_at = now() - interval '31 days'
         where id = any ($1)`,
        [[offline.id, live.id]],
      )

      const { rows } = await client.query(
        'select app_private.purge_deleted_collection_items(30) as purged',
      )
      expect(rows[0].purged).toBe(1)
      expect(await item(client, offline.id)).toBeUndefined()
      expect(await item(client, live.id)).toBeDefined()
    })
  })
})
