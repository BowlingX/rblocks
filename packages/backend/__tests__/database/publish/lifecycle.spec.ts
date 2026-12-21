import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { becomeUser, withRootDb } from '../../helpers/pg-session.js'
import {
  currentDraftId,
  submitAndApplyDraft,
  withPublisher,
} from '../../helpers/publish.js'
import { addTreeNode } from '../../helpers/tree.js'

async function pendingOpIds(
  client: PoolClient,
  publishId: string,
): Promise<string[]> {
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.publish_operation
     where publish_id = $1 and status = 'pending' order by id`,
    [publishId],
  )
  return rows.map((r) => r.id)
}

describe('publish lifecycle', () => {
  test('submit_publish transitions draft → pending and enqueues applyPublish job', () =>
    withPublisher(async (client) => {
      await addTreeNode(client, null, 'sample')
      const publishId = await currentDraftId(client)
      const {
        rows: [submitted],
      } = await client.query(
        `select * from app_public.submit_publish($1, $2)`,
        [publishId, 'first publish'],
      )
      expect(submitted.status).toBe('pending')
      expect(submitted.comment).toBe('first publish')
      expect(submitted.submitted_at).toBeDefined()

      await client.query('RESET role')
      const { rows: jobs } = await client.query(
        `select * from graphile_worker.jobs
         where task_identifier = 'applyPublish'
         and key = 'apply-publish:' || $1`,
        [publishId],
      )
      expect(jobs).toHaveLength(1)
    }))

  test('next edit after submit creates a fresh draft publish', () =>
    withPublisher(async (client) => {
      await addTreeNode(client, null, 'first')
      const first = await currentDraftId(client)
      await client.query(`select app_public.submit_publish($1, null)`, [first])

      await addTreeNode(client, null, 'second')
      const second = await currentDraftId(client)
      expect(second).not.toBe(first)
    }))

  test('submit_publish with a subset splits selected ops into a new pending publish', () =>
    withPublisher(async (client) => {
      await addTreeNode(client, null, 'split-a')
      await addTreeNode(client, null, 'split-b')
      const draftId = await currentDraftId(client)
      const pending = await pendingOpIds(client, draftId)
      expect(pending.length).toBeGreaterThanOrEqual(2)

      const selected = [pending[0]!]
      const {
        rows: [submitted],
      } = await client.query(
        `select * from app_public.submit_publish($1, $2, $3)`,
        [draftId, 'partial', selected],
      )
      expect(submitted.status).toBe('pending')
      expect(submitted.id).not.toBe(draftId)

      const movedOps = await pendingOpIds(client, submitted.id)
      expect(movedOps).toEqual(selected)

      const {
        rows: [draftRow],
      } = await client.query(
        `select status from app_public.publish where id = $1`,
        [draftId],
      )
      expect(draftRow.status).toBe('draft')

      const leftover = await pendingOpIds(client, draftId)
      expect(leftover).not.toContain(selected[0])
      expect(leftover.length).toBe(pending.length - 1)
    }))

  test('submit_publish with excluded ids submits every other pending op', () =>
    withPublisher(async (client) => {
      await addTreeNode(client, null, 'exclude-a')
      await addTreeNode(client, null, 'exclude-b')
      const draftId = await currentDraftId(client)
      const pending = await pendingOpIds(client, draftId)
      const excluded = [pending[0]!]

      const {
        rows: [submitted],
      } = await client.query(
        `select * from app_public.submit_publish($1, null, null, $2)`,
        [draftId, excluded],
      )

      expect(submitted.id).not.toBe(draftId)
      expect(await pendingOpIds(client, submitted.id)).toEqual(pending.slice(1))
      expect(await pendingOpIds(client, draftId)).toEqual(excluded)
    }))

  test('submit_publish with all pending op ids transitions the draft in place', () =>
    withPublisher(async (client) => {
      await addTreeNode(client, null, 'whole')
      const draftId = await currentDraftId(client)
      const ids = await pendingOpIds(client, draftId)
      const {
        rows: [submitted],
      } = await client.query(
        `select * from app_public.submit_publish($1, null, $2)`,
        [draftId, ids],
      )
      expect(submitted.id).toBe(draftId)
      expect(submitted.status).toBe('pending')
    }))

  test('submit_publish with no matching op ids errors', () =>
    withPublisher(async (client) => {
      await addTreeNode(client, null, 'none-match')
      const draftId = await currentDraftId(client)
      await expect(
        client.query(`select app_public.submit_publish($1, null, $2)`, [
          draftId,
          [crypto.randomUUID()],
        ]),
      ).rejects.toThrow(/no pending operations selected/iu)
    }))

  test('leftover ops stay in the draft and can be submitted later', () =>
    withPublisher(async (client) => {
      await addTreeNode(client, null, 'left-a')
      await addTreeNode(client, null, 'left-b')
      const draftId = await currentDraftId(client)
      const pending = await pendingOpIds(client, draftId)

      await client.query(`select app_public.submit_publish($1, null, $2)`, [
        draftId,
        [pending[0]!],
      ])

      const {
        rows: [second],
      } = await client.query(
        `select * from app_public.submit_publish($1, null, null)`,
        [draftId],
      )
      expect(second.id).toBe(draftId)
      expect(second.status).toBe('pending')
    }))

  test('regular user cannot submit', () =>
    withRootDb(async (client) => {
      await becomeUser(client, 'regular-user')
      await addTreeNode(client, null, 'x')
      const {
        rows: [draft],
      } = await client.query(`select * from app_public.current_draft_publish()`)

      await expect(
        client.query(`select app_public.submit_publish($1, null)`, [draft.id]),
      ).rejects.toThrow('Permission denied')
    }))

  test('apply_unpublish clears published state and writes a history row', () =>
    withPublisher(async (client) => {
      const node = await addTreeNode(client, null, 'unpub-target')
      // primeDefaultVariantCache + publish_document via the synchronous path so
      // we start from a published baseline.
      const {
        rows: [variant],
      } = await client.query<{ id: string }>(
        `select id from app_public.document_variant
         where id = app_private.baseline_variant_id($1)`,
        [node.document_id],
      )
      await client.query(
        `update app_public.document_variant
         set current_content = '{"root":[]}'::jsonb,
             current_metadata = '{}'::jsonb,
             content_hash = 'h-unpub'
         where id = $1`,
        [variant!.id],
      )
      await client.query(`select app_public.publish_document($1)`, [
        node.document_id,
      ])

      const {
        rows: [op],
      } = await client.query<{ id: string }>(
        `select (app_public.queue_variant_unpublish($1)).id as id`,
        [variant!.id],
      )
      await client.query(`select app_private.apply_unpublish($1)`, [op!.id])

      const {
        rows: [post],
      } = await client.query(
        `select status, published_data, published_metadata, published_at
         from app_public.document_variant where id = $1`,
        [variant!.id],
      )
      expect(post.status).toBe('draft')
      expect(post.published_data).toBeNull()
      expect(post.published_metadata).toBeNull()
      expect(post.published_at).toBeNull()

      const { rows: history } = await client.query(
        `select action from app_public.document_publish_history
         where variant_id = $1 order by id`,
        [variant!.id],
      )
      expect(history.at(-1)?.action).toBe('unpublish')
    }))

  test('symbol create + publish: tree=symbol, applies cleanly, surfaces source row', () =>
    withPublisher(async (client) => {
      // 1) Create a page so we have an active publish session with a real
      //    `document` op already pending (mirrors the user's reproduction).
      const page = await addTreeNode(client, null, 'sym-host-page')
      await client.query(
        `update app_public.document_variant
         set current_content = '{"root":[]}'::jsonb,
             current_metadata = '{}'::jsonb,
             content_hash = 'h-page'
         where id = app_private.baseline_variant_id($1)`,
        [page.document_id],
      )

      // 2) Create a symbol via the same SQL function the editor calls.
      const {
        rows: [seed],
      } = await client.query<{ id: string }>(`select uuidv7() as id`)
      const symbolId = seed!.id
      await client.query(
        `select * from app_public.create_symbol_with_document(
           $1::uuid, $2::bytea, $3::text, $4::text, null
         )`,
        [symbolId, Buffer.from('sym-data'), 'My symbol', 'my-symbol'],
      )
      // Prime the symbol's variant so apply_publish_content has a non-null
      // current_content to publish.
      await client.query(
        `update app_public.document_variant
         set current_content = '{"root":[]}'::jsonb,
             current_metadata = '{"name":"My symbol"}'::jsonb,
             content_hash = 'h-sym'
         where id = app_private.baseline_variant_id($1)`,
        [symbolId],
      )

      const publishId = await currentDraftId(client)

      // 3) Assert the queued ops tag the symbol correctly.
      const { rows: ops } = await client.query<{
        tree: string
        operation: string
        target_id: string
        status: string
      }>(
        `select tree, operation, target_id, status
         from app_public.publish_operation where publish_id = $1`,
        [publishId],
      )
      const symAdd = ops.find(
        (o) => o.operation === 'add' && o.target_id !== page.id,
      )
      const symContent = ops.find(
        (o) =>
          o.operation === 'publish_content' &&
          o.target_id !== page.document_id &&
          o.target_id !== null,
      )
      expect(symAdd?.tree).toBe('symbol')
      expect(symContent?.tree).toBe('symbol')

      // 4) Apply the publish via the worker's dispatch path — the bug used
      //    to surface here with a node_type enum mismatch raised by
      //    apply_op_add when it hit symbol-tree records via the shared
      //    `record` var.
      await client.query(`select app_private.start_applying_publish($1)`, [
        publishId,
      ])
      const { rows: pending } = await client.query<{
        id: string
        operation: string
      }>(`select * from app_private.list_pending_publish_ops($1)`, [publishId])
      for (const op of pending) {
        const fn =
          op.operation === 'publish_content'
            ? 'app_private.apply_publish_content'
            : op.operation === 'unpublish'
              ? 'app_private.apply_unpublish'
              : 'app_private.apply_tree_op'
        await client.query(`select ${fn}($1)`, [op.id])
      }
      await client.query(`select app_private.finish_publish($1)`, [publishId])

      // 5) All ops marked applied; symbol's variant content published.
      const { rows: postOps } = await client.query<{
        operation: string
        status: string
      }>(
        `select operation, status from app_public.publish_operation
         where publish_id = $1`,
        [publishId],
      )
      for (const o of postOps) {
        expect(o.status).toBe('applied')
      }
      const {
        rows: [symVariant],
      } = await client.query(
        `select status, published_data
         from app_public.document_variant
         where id = app_private.baseline_variant_id($1)`,
        [symbolId],
      )
      expect(symVariant.status).toBe('published')
      expect(symVariant.published_data).toEqual({ root: [] })

      // 6) GraphQL source-resolvers return the symbol_tree row for both
      //    the symbol's `add` and `publish_content` ops (the resolver
      //    consumed by the publish-form's labels).
      const { rows: symRows } = await client.query<{
        id: string
        slug: string
      }>(
        `select s.id, s.slug
         from app_public.publish_operation op,
              lateral app_public.publish_operation_symbol_source(op) s
         where op.publish_id = $1 and op.tree = 'symbol'`,
        [publishId],
      )
      expect(symRows).toHaveLength(2)
      for (const r of symRows) expect(r.slug).toBe('my-symbol')

      // 7) symbol-tree row is NOT mirrored into published_tree (page-only).
      const {
        rows: [pubRow],
      } = await client.query(
        `select count(*)::int as n from app_public.published_tree
         where document_id = $1`,
        [symbolId],
      )
      expect(pubRow.n).toBe(0)
    }))
})

test('publishes_finished_since lists finished publishes after the given time and no draft', () =>
  withPublisher(async (client) => {
    await addTreeNode(client, null, 'finished')
    const { publishId } = await submitAndApplyDraft(client)
    await addTreeNode(client, null, 'still-draft')

    const since = async (offset: string) =>
      (
        await client.query<{ id: string }>(
          `select id from app_public.publishes_finished_since(now() - $1::interval)`,
          [offset],
        )
      ).rows.map((row) => row.id)

    expect(await since('1 second')).toEqual([publishId])
    expect(await since('0 seconds')).toEqual([])
  }))

test('dates a finished publish to the end of its transaction, so a replay finds one that committed late', () =>
  withPublisher(async (client) => {
    await addTreeNode(client, null, 'finished-late')
    const { publishId } = await submitAndApplyDraft(client)
    const { rows } = await client.query<{ disconnected: string }>(
      'select clock_timestamp()::text as disconnected',
    )
    await client.query('set constraints all immediate')
    const { rows: missed } = await client.query<{ id: string }>(
      'select id from app_public.publishes_finished_since($1)',
      [rows[0]!.disconnected],
    )
    expect(missed).toEqual([{ id: publishId }])
  }))
