import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { becomeOwner, becomeUser } from '../../helpers/pg-session.js'
import { currentDraftId, withPublisher } from '../../helpers/publish.js'
import { addTreeNode } from '../../helpers/tree.js'

interface OpRow {
  id: string
  operation: string
  target_id: string
  status: string
  error_reason: string | null
  publish_id: string
}

// Drops any auto-created drafts (the carry-on-failure trigger materialises
// one whenever a publish flips to failed). Resets the global one-draft slot
// so the next addTreeNode / delete_tree_node call starts a fresh draft we
// own.
async function resetDrafts(client: PoolClient) {
  await becomeOwner(client)
  await client.query(`delete from app_public.publish where status = 'draft'`)
}

async function loginAsPublisher(client: PoolClient) {
  await becomeUser(client, 'pub-user', 'pub@test.com', 'Publisher', 'publisher')
}

async function listOps(
  client: PoolClient,
  publishId: string,
): Promise<OpRow[]> {
  const { rows } = await client.query<OpRow>(
    `select id, operation, target_id, status, error_reason, publish_id
     from app_public.publish_operation
     where publish_id = $1
     order by created_at`,
    [publishId],
  )
  return rows
}

async function applyAllOps(client: PoolClient, publishId: string) {
  await client.query(`select app_private.start_applying_publish($1)`, [
    publishId,
  ])
  // Apply each pending op (tree or content) in order, picking the right
  // applier based on the op kind — mirrors the worker's per-op loop.
  await client.query(
    `select case when op.operation = 'publish_content'
              then app_private.apply_publish_content(op.id)
              else app_private.apply_tree_op(op.id)
            end
     from (select id, operation from app_public.publish_operation
           where publish_id = $1 and status = 'pending'
           order by created_at) op`,
    [publishId],
  )
  await client.query(`select app_private.finish_publish($1)`, [publishId])
}

async function publishStatus(
  client: PoolClient,
  publishId: string,
): Promise<string> {
  const { rows } = await client.query<{ status: string }>(
    `select status from app_public.publish where id = $1`,
    [publishId],
  )
  return rows[0]!.status
}

async function freshPublish(client: PoolClient): Promise<string> {
  await becomeOwner(client)
  const { rows } = await client.query<{ id: string }>(
    `insert into app_public.publish (status, created_by)
     values ('pending', null) returning id`,
  )
  return rows[0]!.id
}

// Adds a tree node + the publish_content op via the editor flow, then
// applies the draft so the node lands in published_tree. Returns the node
// so the test can target its id/document_id.
async function seedAppliedNode(client: PoolClient, slug: string) {
  const node = await addTreeNode(client, null, slug)
  const draftId = await currentDraftId(client)
  await applyAllOps(client, draftId)
  return node
}

// Delete a previously-applied node as the publisher in a fresh draft, then
// apply the draft so the delete lands in published_tree (triggering the
// cross-publish cascade).
async function deleteAsPublisherInFreshDraft(
  client: PoolClient,
  nodeId: string,
) {
  await resetDrafts(client)
  await loginAsPublisher(client)
  await client.query(`select app_public.delete_tree_node($1)`, [nodeId])
  const draftId = await currentDraftId(client)
  await applyAllOps(client, draftId)
}

async function seedDocOp(
  client: PoolClient,
  publishId: string,
  operation: 'publish_content' | 'move' | 'rename_slug' | 'delete',
  targetId: string,
  opts: {
    payload?: Record<string, unknown>
    expectedPriorState?: Record<string, unknown>
  } = {},
) {
  await client.query(
    `insert into app_public.publish_operation
       (publish_id, tree, operation, target_id, payload, expected_prior_state,
        status)
     values ($1, 'document', $2, $3, $4::jsonb, $5::jsonb, 'pending')`,
    [
      publishId,
      operation,
      targetId,
      JSON.stringify(opts.payload ?? {}),
      JSON.stringify(opts.expectedPriorState ?? null),
    ],
  )
}

describe('cross-publish supersession', () => {
  test('X1 — D1.delete X applies, then S1.publish_content X is skipped (no exception)', () =>
    withPublisher(async (client) => {
      const node = await seedAppliedNode(client, 'x1')

      // S1: pending publish with a content op for X.
      const s1 = await freshPublish(client)
      await seedDocOp(client, s1, 'publish_content', node.document_id!)

      await deleteAsPublisherInFreshDraft(client, node.id)

      // S1 is already pending; apply directly.
      await applyAllOps(client, s1)

      // X's content op resolved gracefully (skipped), and the cascade fired
      // at delete-apply time too — both paths converge on 'skipped'.
      const s1Ops = await listOps(client, s1)
      const contentOp = s1Ops.find((o) => o.operation === 'publish_content')
      expect(contentOp?.status).toBe('skipped')
      expect(contentOp?.error_reason).toMatch(/superseded|deleted/u)

      // S1 itself is not in a failed state (no carry loop).
      const status = await publishStatus(client, s1)
      expect(status).toBe('applied')
    }))

  test('X3 — D1 cancellation: cascade does NOT fire pre-apply', () =>
    withPublisher(async (client) => {
      const node = await seedAppliedNode(client, 'x3')
      const s1 = await freshPublish(client)
      await seedDocOp(client, s1, 'publish_content', node.document_id!)

      // Queue a delete in a NEW draft but don't apply it.
      await resetDrafts(client)
      await loginAsPublisher(client)
      await client.query(`select app_public.delete_tree_node($1)`, [node.id])
      const d1 = await currentDraftId(client)

      // S1's content op must still be pending — cascade fires at apply
      // time, not at queue time.
      const s1OpsBefore = await listOps(client, s1)
      const contentBefore = s1OpsBefore.find(
        (o) => o.operation === 'publish_content',
      )
      expect(contentBefore?.status).toBe('pending')

      // Cancel D1 (the failed/draft-cancel path) by deleting the draft row.
      await becomeOwner(client)
      await client.query(`delete from app_public.publish where id = $1`, [d1])

      // S1 still pending.
      const s1OpsAfter = await listOps(client, s1)
      const contentAfter = s1OpsAfter.find(
        (o) => o.operation === 'publish_content',
      )
      expect(contentAfter?.status).toBe('pending')
    }))

  test('X5 — apply-time cascade skips other publishes targeting the same row', () =>
    withPublisher(async (client) => {
      const node = await seedAppliedNode(client, 'x5')
      const { rows: variantRows } = await client.query<{ id: string }>(
        `select id from app_public.document_variant
         where id = app_private.baseline_variant_id($1)`,
        [node.document_id!],
      )
      const variantId = variantRows[0]!.id

      // Two pending publishes both touching the same document.
      const s1 = await freshPublish(client)
      const s2 = await freshPublish(client)
      await seedDocOp(client, s1, 'publish_content', variantId)
      await seedDocOp(client, s2, 'rename_slug', node.id, {
        payload: { new_slug: 'renamed' },
        expectedPriorState: { slug: node.slug },
      })

      await deleteAsPublisherInFreshDraft(client, node.id)

      // Cascade should have skipped BOTH ops in the pending publishes.
      const s1Ops = await listOps(client, s1)
      const s2Ops = await listOps(client, s2)
      expect(s1Ops[0]?.status).toBe('skipped')
      expect(s2Ops[0]?.status).toBe('skipped')
      expect(s1Ops[0]?.error_reason).toMatch(/superseded.*another publish/u)
      expect(s2Ops[0]?.error_reason).toMatch(/superseded.*another publish/u)
    }))

  test('X6 — cascade skips symbol-tagged publish_content, not just document', () =>
    withPublisher(async (client) => {
      const node = await seedAppliedNode(client, 'x6')
      const { rows } = await client.query<{ id: string }>(
        `select id from app_public.document_variant
         where id = app_private.baseline_variant_id($1)`,
        [node.document_id!],
      )
      const variantId = rows[0]!.id

      // A variant's content op carries the variant's tree kind, so a symbol
      // variant's publish_content op is tagged 'symbol'. The cascade must skip
      // those too — it previously pinned tree = 'document' and missed them.
      const s1 = await freshPublish(client)
      await becomeOwner(client)
      await client.query(
        `insert into app_public.publish_operation
           (publish_id, tree, operation, target_id, status)
         values ($1, 'symbol', 'publish_content', $2, 'pending')`,
        [s1, variantId],
      )

      const source = await freshPublish(client)
      await client.query(
        `select app_private.cascade_published_delete('symbol', $1, $2, $3)`,
        [node.id, node.document_id, source],
      )

      const s1Ops = await listOps(client, s1)
      expect(s1Ops[0]?.status).toBe('skipped')
      expect(s1Ops[0]?.error_reason).toMatch(/superseded.*another publish/u)
    }))
})
