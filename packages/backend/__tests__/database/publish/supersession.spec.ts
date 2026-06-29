import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { permissionsForRole } from '#lib/permissions.js'

import { currentDraftId, withPublisher } from '../../helpers/publish.js'
import {
  addTreeFolder,
  addTreeNode,
  moveTreeNode,
  primeDefaultVariantCache,
} from '../../helpers/tree.js'

interface OpRow {
  operation: string
  target_id: string
  status: string
  tree: string
  error_reason: string | null
}

async function listOps(
  client: PoolClient,
  publishId: string,
): Promise<OpRow[]> {
  const { rows } = await client.query<OpRow>(
    `select operation, target_id, tree, status, error_reason
     from app_public.publish_operation
     where publish_id = $1
     order by created_at`,
    [publishId],
  )
  return rows
}

async function getNodeOps(client: PoolClient, nodeId: string) {
  const publishId = await currentDraftId(client)
  const ops = await listOps(client, publishId)
  const treeOps = ops.filter((o) => o.target_id === nodeId)
  return {
    publishId,
    all: ops,
    add: treeOps.find((o) => o.operation === 'add'),
    move: treeOps.find((o) => o.operation === 'move'),
    delete: treeOps.find((o) => o.operation === 'delete'),
    updateMetadata: treeOps.find((o) => o.operation === 'update_metadata'),
  }
}

async function getVariantOps(client: PoolClient, variantId: string) {
  const publishId = await currentDraftId(client)
  const ops = await listOps(client, publishId)
  return {
    publishId,
    all: ops,
    content: ops.find(
      (o) => o.operation === 'publish_content' && o.target_id === variantId,
    ),
    unpublish: ops.find(
      (o) => o.operation === 'unpublish' && o.target_id === variantId,
    ),
  }
}

async function reorder(
  client: PoolClient,
  nodeId: string,
  newOrderIndex: string,
) {
  await client.query(`select app_public.reorder_tree_node($1, $2)`, [
    nodeId,
    newOrderIndex,
  ])
}

async function rename(client: PoolClient, nodeId: string, newName: string) {
  await client.query(`select app_public.rename_tree_node_name($1, $2)`, [
    nodeId,
    newName,
  ])
}

async function deleteNode(client: PoolClient, nodeId: string) {
  await client.query(`select app_public.delete_tree_node($1)`, [nodeId])
}

describe('publish queue supersession', () => {
  describe('Rule B: add subsumes subsequent mutations on the same target', () => {
    test('A2 — add + reorder: reorder is skipped', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'a2')
        await reorder(client, node.id, 'a3z')
        const { add, move } = await getNodeOps(client, node.id)
        expect(add?.status).toBe('pending')
        expect(move?.status).toBe('skipped')
        expect(move?.error_reason).toMatch(/superseded.*pending add/u)
      }))

    test('A3 — add + rename: rename is skipped', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'a3')
        await rename(client, node.id, 'Renamed Title')
        const publishId = await currentDraftId(client)
        const ops = await listOps(client, publishId)
        const update = ops.find(
          (o) => o.target_id === node.id && o.operation === 'update_metadata',
        )
        expect(update?.status).toBe('skipped')
      }))

    test('A7 — add D + add F + move D into F still publishes', () =>
      withPublisher(async (client) => {
        const folder = await addTreeFolder(client, null, 'F')
        const doc = await addTreeNode(client, null, 'd')
        // reorder D between root order — fires `move` on D
        await reorder(client, doc.id, 'a0V')
        // move D into F — fires `move` on D again (dedup upsert)
        await moveTreeNode(client, doc.id, folder.id)

        const publishId = await currentDraftId(client)
        const ops = await listOps(client, publishId)

        // 1 add D + 1 publish_content D + 1 add F + 1 skipped move D
        const docOps = ops.filter((o) => o.target_id === doc.id)
        expect(docOps.find((o) => o.operation === 'add')?.status).toBe(
          'pending',
        )
        expect(docOps.find((o) => o.operation === 'move')?.status).toBe(
          'skipped',
        )
        expect(ops.find((o) => o.target_id === folder.id)?.status).toBe(
          'pending',
        )

        // No failed ops — pending set is clean.
        expect(ops.find((o) => o.status === 'failed')).toBeUndefined()
      }))

    test('A8 — add + delete: both ops cancel (Rule A)', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'a8')
        await deleteNode(client, node.id)
        const { add, delete: del } = await getNodeOps(client, node.id)
        expect(add?.status).toBe('skipped')
        expect(del).toBeUndefined()
      }))
  })

  describe('Rule A: delete subsumes prior ops on existing nodes', () => {
    test('B4 — existing node: move + delete → delete pending, move skipped', () =>
      withPublisher(async (client) => {
        const parent = await addTreeFolder(client, null, 'parent')
        const node = await addTreeNode(client, parent.id, 'b4')

        // Submit & apply to publish them — gives us "existing" nodes
        let publishId = await currentDraftId(client)
        await client.query(`select app_public.submit_publish($1, null)`, [
          publishId,
        ])
        // simulate worker apply by directly calling apply_publish flow
        await client.query(`select app_private.start_applying_publish($1)`, [
          publishId,
        ])
        for (const opId of (
          await client.query<{ id: string }>(
            `select id from app_private.list_pending_publish_ops($1)`,
            [publishId],
          )
        ).rows) {
          await client.query(
            `select case when op.operation = 'publish_content' then app_private.apply_publish_content(op.id) else app_private.apply_tree_op(op.id) end
             from app_public.publish_operation op where op.id = $1`,
            [opId.id],
          )
        }
        await client.query(`select app_private.finish_publish($1)`, [publishId])

        // Now start a fresh draft: reorder then delete the SAME node.
        const sibling = await addTreeNode(client, parent.id, 'b4-sibling')
        await reorder(client, node.id, `${sibling['order_index']}V`)
        publishId = await currentDraftId(client)
        await deleteNode(client, node.id)

        const ops = await listOps(client, publishId)
        const nodeOps = ops.filter((o) => o.target_id === node.id)
        expect(nodeOps.find((o) => o.operation === 'delete')?.status).toBe(
          'pending',
        )
        expect(nodeOps.find((o) => o.operation === 'move')?.status).toBe(
          'skipped',
        )
      }))
  })

  describe('Rule C: delete of a document tree row cascades to publish_content', () => {
    test('C2 — add doc + delete doc → publish_content op also skipped', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'c2')
        const publishId = await currentDraftId(client)
        const { rows: variantRows } = await client.query<{ id: string }>(
          `select id from app_public.document_variant
           where id = app_private.baseline_variant_id($1)`,
          [node.document_id],
        )
        const variantId = variantRows[0]!.id

        // Sanity: publish_content was auto-queued targeting the variant.
        const beforeOps = await listOps(client, publishId)
        const contentBefore = beforeOps.find(
          (o) => o.operation === 'publish_content',
        )
        expect(contentBefore?.target_id).toBe(variantId)
        expect(contentBefore?.status).toBe('pending')

        await deleteNode(client, node.id)

        const afterOps = await listOps(client, publishId)
        const contentAfter = afterOps.find(
          (o) => o.operation === 'publish_content' && o.target_id === variantId,
        )
        // Rule C catches the cross-target cascade (tree delete → variant content op).
        expect(contentAfter?.status).toBe('skipped')
      }))

    test('C3 — add symbol + delete symbol → publish_content op also skipped', () =>
      withPublisher(async (client) => {
        const symbolId = (
          await client.query<{ id: string }>(`select uuidv7() as id`)
        ).rows[0]!.id
        const {
          rows: [node],
        } = await client.query<{ id: string }>(
          `select id from app_public.create_symbol_with_document(
             $1::uuid, $2::bytea, $3::text, $4::text, null
           )`,
          [symbolId, Buffer.from('sym'), 'C3 Symbol', 'c3-symbol'],
        )
        // Symbols publish their content via a content_hash change (editor sync),
        // not the tree add — prime it so a pending publish_content op exists.
        await primeDefaultVariantCache(client, symbolId, { hash: 'c3-hash' })

        // The baseline variant shares the document id.
        const variantId = symbolId

        const before = await getVariantOps(client, variantId)
        expect(before.content?.tree).toBe('symbol')
        expect(before.content?.status).toBe('pending')

        await client.query(`select app_public.delete_symbol_node($1)`, [
          node!.id,
        ])

        const after = await getVariantOps(client, variantId)
        expect(after.content?.status).toBe('skipped')
      }))
  })

  describe('Rule D: publish_content and unpublish are mutually exclusive', () => {
    test('queueing unpublish skips a pending publish_content for the same variant', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'd1')
        const { rows: vrows } = await client.query<{ id: string }>(
          `select app_private.baseline_variant_id($1) as id`,
          [node.document_id],
        )
        const variantId = vrows[0]!.id
        // Auto-queued publish_content op exists from the addTreeNode trigger.
        await client.query(`select app_public.queue_variant_unpublish($1)`, [
          variantId,
        ])

        const { content, unpublish } = await getVariantOps(client, variantId)
        expect(content?.status).toBe('skipped')
        expect(unpublish?.status).toBe('pending')
      }))

    test('queueing publish_content skips a pending unpublish for the same variant', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'd2')
        const { rows: vrows } = await client.query<{ id: string }>(
          `select app_private.baseline_variant_id($1) as id`,
          [node.document_id],
        )
        const variantId = vrows[0]!.id
        await client.query(`select app_public.queue_variant_unpublish($1)`, [
          variantId,
        ])
        await client.query(
          `select app_public.queue_variant_publish_content($1)`,
          [variantId],
        )

        const { content, unpublish } = await getVariantOps(client, variantId)
        expect(unpublish?.status).toBe('skipped')
        expect(content?.status).toBe('pending')
      }))
  })

  describe('cleanup_publish_ops sweep', () => {
    test('F — idempotent: a second call is a no-op', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'f')
        await reorder(client, node.id, 'aV')
        const publishId = await currentDraftId(client)

        await client.query(`select app_private.cleanup_publish_ops($1)`, [
          publishId,
        ])
        const opsAfter1 = await listOps(client, publishId)
        const updates1 = opsAfter1.map((o) => `${o.operation}:${o.status}`)

        await client.query(`select app_private.cleanup_publish_ops($1)`, [
          publishId,
        ])
        const opsAfter2 = await listOps(client, publishId)
        const updates2 = opsAfter2.map((o) => `${o.operation}:${o.status}`)

        expect(updates2).toEqual(updates1)
      }))

    test('F — submit_publish invokes the sweep (catches superseded ops added pre-trigger fix)', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'f-submit')
        const publishId = await currentDraftId(client)
        // Manually demote a superseded mutation to pending to simulate a
        // sequence the trigger path missed (the sweep is the safety net).
        await client.query('reset role')
        await client.query('set role to rblocks_backend_owner')
        await client.query(
          `insert into app_public.publish_operation
            (publish_id, tree, operation, target_id, payload,
             expected_prior_state, status)
           values ($1, 'document', 'rename_slug', $2, '{"new_slug":"forced"}'::jsonb,
                   '{"slug":"prev"}'::jsonb, 'pending')
           on conflict (publish_id, tree, target_id, operation) do update
             set status = 'pending', error_reason = null, updated_at = now()`,
          [publishId, node.id],
        )
        await client.query('reset role')
        await client.query(
          `select set_config('role', $1, true),
                  set_config('jwt.claims.user_id', $2, true),
                  set_config('jwt.claims.role', 'publisher', true),
                  set_config('jwt.claims.permissions', $3, true)`,
          [
            'rblocks_backend_client',
            'pub-user',
            permissionsForRole('publisher').join(' '),
          ],
        )
        await client.query(`select app_public.submit_publish($1, null)`, [
          publishId,
        ])

        const ops = await listOps(client, publishId)
        const renamed = ops.find(
          (o) => o.target_id === node.id && o.operation === 'rename_slug',
        )
        expect(renamed?.status).toBe('skipped')
      }))
  })

  describe('E — carry-on-failure does not re-queue skipped ops', () => {
    test('only failed (not skipped) ops are copied into the new draft', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'e1')
        // Trigger Rule B: reorder produces a skipped move.
        await reorder(client, node.id, 'aV')
        const failedPublishId = await currentDraftId(client)

        await client.query('reset role')
        await client.query('set role to rblocks_backend_owner')
        // Mark only the add as failed; leave the skipped move as skipped.
        await client.query(
          `update app_public.publish_operation
           set status = 'failed', error_reason = 'simulated', applied_at = now()
           where publish_id = $1 and operation = 'add'`,
          [failedPublishId],
        )
        await client.query(
          `update app_public.publish set status = 'failed' where id = $1`,
          [failedPublishId],
        )

        const { rows: drafts } = await client.query<{ id: string }>(
          `select id from app_public.publish where status = 'draft'`,
        )
        expect(drafts).toHaveLength(1)
        const carriedOps = await listOps(client, drafts[0]!.id)
        // The skipped move did NOT carry — only the originally-failed add did.
        expect(carriedOps.find((o) => o.operation === 'move')).toBeUndefined()
        expect(carriedOps.find((o) => o.operation === 'add')?.target_id).toBe(
          node.id,
        )
      }))
  })
})
