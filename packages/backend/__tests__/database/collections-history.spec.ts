import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import {
  createItem,
  deleteItem,
  redirect,
  redirects,
  unpublishItem,
  updateItem,
} from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import { becomeOwner, becomeUser } from '../helpers/pg-session.js'
import {
  applySubmitted,
  becomePublisher,
  submitAndApplyDraft,
  submitDraft,
  withPublisher,
} from '../helpers/publish.js'

interface HistoryRow {
  id: string
  action: string
  data: { source: string } | null
  created_by: string | null
  published_by: string | null
}

async function begin(client: PoolClient) {
  await syncIndexSpec(client, { collections: [redirects] })
}

async function history(client: PoolClient, itemId: string) {
  const { rows } = await client.query<HistoryRow>(
    `select id, action, data, created_by, published_by
     from app_public.collection_item_history where item_id = $1
     order by created_at, id`,
    [itemId],
  )
  return rows
}

const sourcesOf = (rows: HistoryRow[]) =>
  rows.map((row) => [row.action, row.data?.source ?? null])

describe('collection item history', () => {
  test('records every applied publish, unpublish and deletion', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const item = await createItem(client, 'redirects', redirect('/a'))
      await submitAndApplyDraft(client)
      await updateItem(client, item.id, redirect('/b'))
      await submitAndApplyDraft(client)
      await unpublishItem(client, item.id)
      await submitAndApplyDraft(client)
      await updateItem(client, item.id, redirect('/c'))
      await submitAndApplyDraft(client)
      await deleteItem(client, item.id)
      await submitAndApplyDraft(client)

      expect(sourcesOf(await history(client, item.id))).toEqual([
        ['publish', '/a'],
        ['publish', '/b'],
        ['unpublish', null],
        ['publish', '/c'],
        ['unpublish', null],
      ])
    })
  })

  test('records an unpublish only when the item was live', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const item = await createItem(client, 'redirects', redirect('/a'))
      await submitAndApplyDraft(client)
      await unpublishItem(client, item.id)
      const first = await submitDraft(client)
      await unpublishItem(client, item.id)
      await applySubmitted(client, first)
      await submitAndApplyDraft(client)

      expect(sourcesOf(await history(client, item.id))).toEqual([
        ['publish', '/a'],
        ['unpublish', null],
      ])
    })
  })

  test('records one change per item when a publish applies two of its operations', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const item = await createItem(client, 'redirects', redirect('/a'))
      const first = await submitAndApplyDraft(client)
      await unpublishItem(client, item.id)
      await becomeOwner(client)
      await client.query(
        `insert into app_public.publish_operation
           (publish_id, tree, operation, target_id, payload, created_by, status, attempt_count)
         select publish_id, tree, 'publish_content', target_id, payload, created_by, 'pending', 1
         from app_public.publish_operation
         where target_id = $1 and operation = 'unpublish' and status = 'pending'`,
        [item.id],
      )
      await becomePublisher(client)
      const { auditId } = await submitAndApplyDraft(client, { audit: true })

      await becomeOwner(client)
      const { rows } = await client.query<{
        operation: string
        before: string | null
      }>(
        `select c.operation::text, b.publish_id::text as before
         from app_public.audit_publish_change c
         left join app_public.collection_item_history b on b.id = c.before_item_history_id
         where c.audit_id = $1 and c.item_id = $2`,
        [auditId, item.id],
      )
      expect(rows).toEqual([
        { operation: 'publish_content', before: first.publishId },
      ])
    })
  })

  test('names the editor and the submitter', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      await becomeOwner(client)
      await becomeUser(client, 'editor-two', 'two@test.com', 'Editor Two')
      const item = await createItem(client, 'redirects', redirect('/a'))
      await becomeOwner(client)
      await becomePublisher(client)
      await submitAndApplyDraft(client)

      const [entry] = await history(client, item.id)
      expect(entry).toMatchObject({
        created_by: 'editor-two',
        published_by: 'pub-user',
      })
    })
  })

  test('links each version to the one published before it', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const item = await createItem(client, 'redirects', redirect('/a'))
      await submitAndApplyDraft(client)
      await unpublishItem(client, item.id)
      await submitAndApplyDraft(client)
      await updateItem(client, item.id, redirect('/b'))
      await submitAndApplyDraft(client)

      const { rows } = await client.query<{ source: string | null }>(
        `select (app_public.collection_item_history_previous(h)).data ->> 'source' as source
         from app_public.collection_item_history h
         where h.item_id = $1 order by h.created_at, h.id`,
        [item.id],
      )
      expect(rows.map((row) => row.source)).toEqual([null, '/a', '/a'])
    })
  })

  test('needs content_read', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const item = await createItem(client, 'redirects', redirect('/a'))
      await submitAndApplyDraft(client)
      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read_published', true)`,
      )

      expect(await history(client, item.id)).toEqual([])
    })
  })

  test('prunes all but the newest entries per item', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const item = await createItem(client, 'redirects', redirect('/a'))
      await submitAndApplyDraft(client)
      await updateItem(client, item.id, redirect('/b'))
      await submitAndApplyDraft(client)
      await updateItem(client, item.id, redirect('/c'))
      await submitAndApplyDraft(client)
      await becomeOwner(client)

      const { rows } = await client.query<{ deleted: string }>(
        'select app_private.prune_collection_item_history(1, 0) as deleted',
      )

      expect(rows[0]!.deleted).toBe('2')
      expect(sourcesOf(await history(client, item.id))).toEqual([
        ['publish', '/c'],
      ])
    })
  })

  describe('in publish audits', () => {
    async function changes(client: PoolClient, auditId: string) {
      await becomeOwner(client)
      const { rows } = await client.query(
        `select c.operation, c.label, c.collection_name,
                b.action as before, a.data ->> 'source' as after
         from app_public.audit_publish_change c
         left join app_public.collection_item_history b on b.id = c.before_item_history_id
         left join app_public.collection_item_history a on a.id = c.after_item_history_id
         where c.audit_id = $1 order by c.label`,
        [auditId],
      )
      return rows
    }

    test('point at the versions around each item change', async () => {
      await withPublisher(async (client) => {
        await begin(client)
        const item = await createItem(client, 'redirects', redirect('/a'))
        await submitAndApplyDraft(client)
        await unpublishItem(client, item.id)
        await submitAndApplyDraft(client)
        await updateItem(client, item.id, redirect('/b'))
        const { auditId } = await submitAndApplyDraft(client, { audit: true })

        expect(await changes(client, auditId!)).toEqual([
          {
            operation: 'publish_content',
            label: '/b',
            collection_name: 'redirects',
            before: 'unpublish',
            after: '/b',
          },
        ])
      })
    })

    test('filter by label', async () => {
      await withPublisher(async (client) => {
        await begin(client)
        await createItem(client, 'redirects', redirect('/alpha'))
        await createItem(client, 'redirects', redirect('/beta'))
        const { auditId } = await submitAndApplyDraft(client, { audit: true })
        await becomeOwner(client)

        const { rows } = await client.query<{ label: string }>(
          `select c.label from app_public.audit_publish_detail d,
             app_public.audit_publish_detail_changes(d, 'BE') c
           where d.audit_id = $1`,
          [auditId],
        )
        expect(rows.map((row) => row.label)).toEqual(['/beta'])
      })
    })

    test('keep the versions they point at from pruning until the audit is gone', async () => {
      await withPublisher(async (client) => {
        await begin(client)
        const item = await createItem(client, 'redirects', redirect('/a'))
        const { auditId } = await submitAndApplyDraft(client, { audit: true })
        await updateItem(client, item.id, redirect('/b'))
        await submitAndApplyDraft(client)
        await becomeOwner(client)
        const prune = async () =>
          (
            await client.query<{ deleted: string }>(
              'select app_private.prune_collection_item_history(0, 0) as deleted',
            )
          ).rows[0]!.deleted

        expect(await prune()).toBe('1')
        await client.query('delete from app_public.audit_log where id = $1', [
          auditId,
        ])
        expect(await prune()).toBe('1')
      })
    })

    test('lose their versions when the item is purged', async () => {
      await withPublisher(async (client) => {
        await begin(client)
        const item = await createItem(client, 'redirects', redirect('/a'))
        const { auditId } = await submitAndApplyDraft(client, { audit: true })
        await deleteItem(client, item.id)
        await submitAndApplyDraft(client)
        await client.query(
          `select app_public.purge_collection_item($1, revision)
           from app_public.collection_item where id = $1`,
          [item.id],
        )

        expect(await changes(client, auditId!)).toEqual([
          {
            operation: 'publish_content',
            label: '/a',
            collection_name: 'redirects',
            before: null,
            after: null,
          },
        ])
      })
    })
  })
})
