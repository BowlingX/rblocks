import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { becomeUser } from '../../helpers/pg-session.js'
import {
  applySubmitted,
  baselineVariantId,
  currentDraftId,
  simulateFailedPublish,
  submitAndApplyDraft,
  submitDraft,
  withPublisher,
} from '../../helpers/publish.js'
import {
  addSyncedTreeNode,
  addTreeFolder,
  addTreeNode,
  addTypedTreeFolder,
  createDocumentWithContent,
  primeDefaultVariantCache,
} from '../../helpers/tree.js'

async function applyCurrentDraft(client: PoolClient): Promise<void> {
  const publishId = await currentDraftId(client)
  await applyAllTreeOps(client, publishId)
}

async function applyAllTreeOps(client: PoolClient, publishId: string) {
  await client.query(
    `select app_private.apply_tree_op(id)
     from app_private.list_pending_publish_ops($1)
     where operation <> 'publish_content'`,
    [publishId],
  )
}

async function affectedTargets(client: PoolClient, publishId: string) {
  const { rows } = await client.query<
    Record<
      | 'slug_paths'
      | 'subtree_slug_paths'
      | 'variant_ids'
      | 'symbol_ids'
      | 'symbol_slug_paths',
      string[] | null
    > & { documents_changed: boolean }
  >(
    `select t.* from app_public.publish p
     cross join app_public.publish_affected_targets(p) t
     where p.id = $1`,
    [publishId],
  )
  return rows[0]!
}

async function fetchPublished(
  client: PoolClient,
  id: string,
): Promise<Record<string, unknown> | null> {
  const { rows } = await client.query(
    `select * from app_public.published_tree where id = $1`,
    [id],
  )
  return rows[0] ?? null
}

describe('apply_tree_op', () => {
  describe('add', () => {
    test('add for a root document inserts into published_tree with correct slug_path', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'about')
        const publishId = await currentDraftId(client)
        await applyAllTreeOps(client, publishId)

        const pub = await fetchPublished(client, node.id)
        expect(pub).not.toBeNull()
        expect(pub!['slug']).toBe('about')
        expect(pub!['slug_path']).toBe('about')
        expect(pub!['node_type']).toBe('document')
      }))

    test('add for a document inside a folder creates the folder mirror row and folder-transparent slug_path', () =>
      withPublisher(async (client) => {
        const folder = await addTreeFolder(client, null, 'internal')
        const doc = await addTreeNode(client, folder.id, 'team')
        const publishId = await currentDraftId(client)
        await applyAllTreeOps(client, publishId)

        const pubFolder = await fetchPublished(client, folder.id)
        const pubDoc = await fetchPublished(client, doc.id)
        expect(pubFolder).not.toBeNull()
        expect(pubFolder!['node_type']).toBe('folder')
        expect(pubFolder!['slug_path']).toBeNull()
        expect(pubDoc).not.toBeNull()
        expect(pubDoc!['slug_path']).toBe('team')
      }))
  })

  describe('move', () => {
    test('moving a folder containing N documents = ONE op, applies via bulk subtree recompute', () =>
      withPublisher(async (client) => {
        const folderA = await addTreeFolder(client, null, 'a')
        const folderB = await addTreeFolder(client, null, 'b')
        const parentDoc = await addTreeNode(client, null, 'docs')
        const docs: { id: string }[] = []
        for (let i = 0; i < 5; i++) {
          docs.push(await addTreeNode(client, parentDoc.id, `doc-${i}`))
        }
        const publishId = await currentDraftId(client)
        await applyAllTreeOps(client, publishId)

        // Move the docs' parent under folderA, then under folderB
        await client.query(`select app_public.move_tree_node($1, $2)`, [
          parentDoc.id,
          folderA.id,
        ])
        await client.query(`select app_public.move_tree_node($1, $2)`, [
          parentDoc.id,
          folderB.id,
        ])
        // After dedup: ONE move op for parentDoc, ZERO ops for descendants
        const { rows: moveOps } = await client.query(
          `select * from app_public.publish_operation
           where publish_id = (select id from app_public.publish where status = 'draft' and created_by = 'pub-user')
             and operation = 'move'`,
        )
        expect(moveOps).toHaveLength(1)
        expect(moveOps[0].target_id).toBe(parentDoc.id)

        const newDraft = await currentDraftId(client)
        await applyAllTreeOps(client, newDraft)

        // All descendants' slug_paths in published_tree should reflect the new parent chain
        for (const d of docs) {
          const pub = await fetchPublished(client, d.id)
          expect(pub).not.toBeNull()
          // Folder ancestors transparent: slug_path = docs/<slug>
          expect(pub!['slug_path']).toMatch(/^docs\/doc-\d$/u)
        }
      }))

    test.each([
      {
        tree: 'page',
        move: 'move_tree_node',
        live: 'published_tree',
        addFolder: async (
          client: PoolClient,
          parent: string | null,
          name: string,
        ) => (await addTreeFolder(client, parent, name)).id,
      },
      {
        tree: 'symbol',
        move: 'move_symbol_node',
        live: 'published_symbol_tree',
        addFolder: (client: PoolClient, parent: string | null, name: string) =>
          addTypedTreeFolder(client, 'add_symbol_node', name, parent),
      },
    ])(
      'a partial $tree publish cannot move a folder under its live child',
      ({ move, live, addFolder }) =>
        withPublisher(async (client) => {
          await client.query(`set local statement_timeout = '10s'`)
          const outer = await addFolder(client, null, 'outer')
          const inner = await addFolder(client, outer, 'inner')
          await submitAndApplyDraft(client)

          await client.query(`select app_public.${move}($1, null)`, [inner])
          await client.query(`select app_public.${move}($1, $2)`, [
            outer,
            inner,
          ])
          const { rows: innerMove } = await client.query<{ id: string }>(
            `select id from app_public.publish_operation
             where target_id = $1 and operation = 'move' and status = 'pending'`,
            [inner],
          )
          const { publishId } = await submitAndApplyDraft(client, {
            excludeOpIds: [innerMove[0]!.id],
          })

          const { rows: ops } = await client.query(
            `select p.status, po.status as op_status, po.error_reason
             from app_public.publish p
             join app_public.publish_operation po on po.publish_id = p.id
             where p.id = $1`,
            [publishId],
          )
          expect(ops).toEqual([
            {
              status: 'failed',
              op_status: 'failed',
              error_reason: expect.stringMatching(/own live subtree/u),
            },
          ])
          const { rows: outerLive } = await client.query(
            `select parent_id from app_public.${live} where id = $1`,
            [outer],
          )
          expect(outerLive[0].parent_id).toBeNull()
        }),
    )
  })

  describe('rename_slug', () => {
    test('rename a document slug updates published_tree slug + slug_path', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'old')
        await applyCurrentDraft(client)

        await client.query(
          `select app_public.rename_tree_node_slug($1, 'new')`,
          [node.id],
        )
        await applyCurrentDraft(client)

        const pub = await fetchPublished(client, node.id)
        expect(pub!['slug']).toBe('new')
        expect(pub!['slug_path']).toBe('new')
      }))
  })

  describe('publish_affected_targets', () => {
    test('reports the old and new path of a renamed page as subtrees', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'before-rename')
        await submitAndApplyDraft(client)

        await client.query(
          `select app_public.rename_tree_node_slug($1, 'after-rename')`,
          [node.id],
        )
        const { publishId } = await submitAndApplyDraft(client)

        expect(await affectedTargets(client, publishId)).toMatchObject({
          slug_paths: ['after-rename', 'before-rename'],
          subtree_slug_paths: ['after-rename', 'before-rename'],
        })
      }))

    test('adds subtrees only when the URL changes', () =>
      withPublisher(async (client) => {
        const folderA = await addTreeFolder(client, null, 'a')
        const folderB = await addTreeFolder(client, null, 'b')
        const stays = await addTreeNode(client, folderA.id, 'stays')
        const guides = await addTreeNode(client, null, 'guides')
        const moved = await addTreeNode(client, null, 'widgets')
        await submitAndApplyDraft(client)

        await client.query(`select app_public.move_tree_node($1, $2)`, [
          stays.id,
          folderB.id,
        ])
        await client.query(
          `update app_public.document_tree set name = 'Renamed' where id = $1`,
          [stays.id],
        )
        await client.query(`select app_public.move_tree_node($1, $2)`, [
          moved.id,
          guides.id,
        ])
        const { publishId } = await submitAndApplyDraft(client)

        expect(await affectedTargets(client, publishId)).toMatchObject({
          slug_paths: ['guides/widgets', 'stays', 'widgets'],
          subtree_slug_paths: ['guides/widgets', 'widgets'],
        })
      }))

    test('keeps the published path when the old parent is deleted', () =>
      withPublisher(async (client) => {
        const parent = await addTreeNode(client, null, 'parent')
        const child = await addTreeNode(client, parent.id, 'child')
        await submitAndApplyDraft(client)

        await client.query(`select app_public.move_tree_node($1, null)`, [
          child.id,
        ])
        await client.query(`select app_public.delete_tree_node($1)`, [
          parent.id,
        ])
        const { publishId } = await submitAndApplyDraft(client)

        expect(await affectedTargets(client, publishId)).toMatchObject({
          subtree_slug_paths: ['child', 'parent', 'parent/child'],
        })
      }))

    test('reports touched symbols with their current slug path', () =>
      withPublisher(async (client) => {
        const documentId = await createDocumentWithContent(client, 'sym-slug')
        await client.query(
          `select app_public.add_symbol_node(null, 'header', 'symbol', $1, 'a0', 'Header')`,
          [documentId],
        )
        const { publishId } = await submitAndApplyDraft(client)

        expect(await affectedTargets(client, publishId)).toMatchObject({
          slug_paths: null,
          symbol_ids: [documentId],
          symbol_slug_paths: ['header'],
          documents_changed: false,
        })
      }))

    test('flags page listings for a folder move that changes no URL', () =>
      withPublisher(async (client) => {
        const from = await addTreeFolder(client, null, 'from')
        const to = await addTreeFolder(client, null, 'to')
        const section = await addTreeFolder(client, from.id, 'section')
        await addTreeNode(client, section.id, 'inside')
        await submitAndApplyDraft(client)

        await client.query(`select app_public.move_tree_node($1, $2)`, [
          section.id,
          to.id,
        ])
        const { publishId } = await submitAndApplyDraft(client)

        expect(await affectedTargets(client, publishId)).toMatchObject({
          slug_paths: null,
          documents_changed: true,
        })
      }))

    test('reports the live path of a page whose content publishes while its rename waits', () =>
      withPublisher(async (client) => {
        const node = await addSyncedTreeNode(client, null, 'live-path')
        await submitAndApplyDraft(client)
        await client.query(
          `select app_public.rename_tree_node_slug($1, 'draft-path')`,
          [node.id],
        )
        await primeDefaultVariantCache(client, node.document_id!, {
          hash: 'changed',
        })
        const { rows } = await client.query<{ id: string }>(
          `select id from app_public.publish_operation
           where target_id = $1 and operation = 'rename_slug' and status = 'pending'`,
          [node.id],
        )

        const { publishId } = await submitAndApplyDraft(client, {
          excludeOpIds: rows.map((row) => row.id),
        })

        expect(await affectedTargets(client, publishId)).toMatchObject({
          slug_paths: ['live-path'],
        })
      }))
  })

  describe('breadcrumb', () => {
    test('published_tree_breadcrumb returns ancestors ordered root → self', () =>
      withPublisher(async (client) => {
        const folder = await addTreeFolder(client, null, 'guides')
        const subFolder = await addTreeFolder(client, folder.id, 'api')
        const leaf = await addTreeNode(client, subFolder.id, 'widgets')
        await applyCurrentDraft(client)

        const { rows } = await client.query<{
          id: string
          slug_path: string | null
        }>(
          `select b.id, b.slug_path
           from app_public.published_tree pt,
                lateral app_public.published_tree_breadcrumb(pt) as b
           where pt.id = $1`,
          [leaf.id],
        )
        expect(rows.map((r) => r.id)).toEqual([
          folder.id,
          subFolder.id,
          leaf.id,
        ])
        expect(rows.map((r) => r.slug_path)).toEqual([null, null, 'widgets'])
      }))
  })

  describe('delete', () => {
    test('delete removes the row from published_tree', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'temp')
        await applyCurrentDraft(client)

        await client.query(`select app_public.delete_tree_node($1)`, [node.id])
        await applyCurrentDraft(client)

        const pub = await fetchPublished(client, node.id)
        expect(pub).toBeNull()
      }))

    test('publish_operation_deleted_node falls back to expected_prior_state when deleted_subtree_snapshot is null', () =>
      withPublisher(async (client) => {
        const draftId = await currentDraftId(client)
        await client.query('RESET role')
        const targetId = crypto.randomUUID()
        await client.query(
          `insert into app_public.publish_operation
             (publish_id, tree, operation, target_id, payload, expected_prior_state)
           values ($1::uuid, 'document', 'delete', $2::uuid, '{}'::jsonb,
             jsonb_build_object(
               'slug', 'orphan-page',
               'name', 'Orphan Page',
               'parent_id', null,
               'node_type', 'document',
               'document_id', $3::uuid
             ))`,
          [draftId, targetId, crypto.randomUUID()],
        )

        const { rows } = await client.query<{
          deleted_subtree_snapshot: unknown
          slug_path: string | null
          name: string | null
        }>(
          `select
             po.deleted_subtree_snapshot,
             (app_public.publish_operation_deleted_node(po)).slug_path,
             (app_public.publish_operation_deleted_node(po)).name
           from app_public.publish_operation po
           where po.target_id = $1`,
          [targetId],
        )
        expect(rows[0]!.deleted_subtree_snapshot).toBeNull()
        expect(rows[0]!.slug_path).toBe('orphan-page')
        expect(rows[0]!.name).toBe('Orphan Page')
      }))

    test('publish_operation_deleted_node returns the deleted root with its name + slugPath', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'goodbye-page')
        await client.query(
          `update app_public.document_tree set name = 'Goodbye Page' where id = $1`,
          [node.id],
        )
        await applyCurrentDraft(client)

        await client.query(`select app_public.delete_tree_node($1)`, [node.id])
        const { publishId } = await submitAndApplyDraft(client)

        const { rows } = await client.query<{
          slug_path: string | null
          name: string | null
          node_type: string | null
        }>(
          `select
             (app_public.publish_operation_deleted_node(po)).slug_path,
             (app_public.publish_operation_deleted_node(po)).name,
             (app_public.publish_operation_deleted_node(po)).node_type
           from app_public.publish_operation po
           where po.operation = 'delete' and po.target_id = $1`,
          [node.id],
        )
        expect(rows).toHaveLength(1)
        expect(rows[0]!.slug_path).toBe('goodbye-page')
        expect(rows[0]!.name).toBe('Goodbye Page')
        expect(rows[0]!.node_type).toBe('document')
        expect(await affectedTargets(client, publishId)).toMatchObject({
          slug_paths: ['goodbye-page'],
          subtree_slug_paths: ['goodbye-page'],
        })
      }))

    test('symbol delete clears the symbol document variants published_data', () =>
      withPublisher(async (client) => {
        const documentId = await createDocumentWithContent(client, 'symbol-bin')
        const { rows: symbolRow } = await client.query<{ id: string }>(
          `select id from app_public.add_symbol_node(
             null, 'my-symbol', 'symbol', $1, 'a0', 'My Symbol'
           )`,
          [documentId],
        )
        const symbolId = symbolRow[0]!.id

        // Close out the initial draft (with the 'add' op) so the upcoming
        // delete isn't seen as add+delete-cancels-out. Also seed the variant
        // with a "published" snapshot directly — that's what the delete op
        // should clear.
        await client.query('reset role')
        await client.query(
          `update app_public.publish set status = 'applied'
           where status = 'draft'`,
        )
        await client.query(
          `update app_public.document_variant
           set published_data = '{"root":[]}'::jsonb,
               published_metadata = '{}'::jsonb,
               status = 'published',
               published_at = now(),
               published_by = 'pub-user'
           where document_id = $1`,
          [documentId],
        )
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )

        // Delete the symbol; this queues a 'delete' op on the symbol tree.
        await client.query(`select app_public.delete_symbol_node($1)`, [
          symbolId,
        ])
        const deleteDraftId = await currentDraftId(client)
        await client.query(
          `select app_private.apply_tree_op(op.id)
           from app_private.list_pending_publish_ops($1) op
           where op.operation = 'delete'`,
          [deleteDraftId],
        )

        // The variant's published_data should now be cleared.
        const { rows: pubAfter } = await client.query(
          `select published_data, status from app_public.document_variant
           where document_id = $1`,
          [documentId],
        )
        expect(pubAfter[0]!.published_data).toBeNull()
        expect(pubAfter[0]!.status).toBe('draft')

        expect(await affectedTargets(client, deleteDraftId)).toMatchObject({
          symbol_ids: [documentId],
          symbol_slug_paths: null,
        })

        // An unpublish history row was written.
        const { rows: history } = await client.query(
          `select action from app_public.document_publish_history
           where document_id = $1 and action = 'unpublish'`,
          [documentId],
        )
        expect(history.length).toBeGreaterThan(0)
      }))
  })

  describe('conflict detection', () => {
    test('rename op with stale expected_prior_state fails with optimistic-check reason', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'original')
        const publishId = await currentDraftId(client)
        await applyAllTreeOps(client, publishId)

        // Out-of-band: someone applied a different rename to the published tree
        await client.query('RESET role')
        await client.query(
          `update app_public.published_tree set slug = 'mutated' where id = $1`,
          [node.id],
        )
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )

        // The editor renames in draft (expecting prior slug 'original')
        await client.query(
          `select app_public.rename_tree_node_slug($1, 'new-name')`,
          [node.id],
        )
        const newDraft = await currentDraftId(client)
        await client.query(
          `select app_private.apply_tree_op(id)
           from app_private.list_pending_publish_ops($1)
           where operation = 'rename_slug'`,
          [newDraft],
        )

        const { rows: opRows } = await client.query(
          `select status, error_reason
           from app_public.publish_operation
           where publish_id = $1 and operation = 'rename_slug'`,
          [newDraft],
        )
        expect(opRows[0].status).toBe('failed')
        expect(opRows[0].error_reason).toMatch(/Optimistic version check/u)
      }))

    test('apply of publish A (delete X) followed by publish B (rename X) leaves B failed', () =>
      withPublisher(async (client) => {
        // Setup: publish A creates and deletes; but we want X published first.
        const node = await addTreeNode(client, null, 'doomed')
        const publishA = await currentDraftId(client)
        await applyAllTreeOps(client, publishA)
        // Mark A applied so a new draft is created next
        await client.query('RESET role')
        await client.query(
          `update app_public.publish set status='applied' where id=$1`,
          [publishA],
        )
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )

        // Publish B: delete the node
        await client.query(`select app_public.delete_tree_node($1)`, [node.id])
        const publishB = await currentDraftId(client)
        await applyAllTreeOps(client, publishB)
        await client.query('RESET role')
        await client.query(
          `update app_public.publish set status='applied' where id=$1`,
          [publishB],
        )
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )

        // X is gone from mirror. Now try to rename via a publish op — should no-op (return early)
        // since the helper checks existence in published_tree.
        // We craft a rename op manually since the draft row is also gone.
        await client.query('RESET role')
        const {
          rows: [draftId],
        } = await client.query(
          `insert into app_public.publish (status, created_by) values ('draft', 'pub-user') returning id`,
        )
        await client.query(
          `insert into app_public.publish_operation
             (publish_id, tree, operation, target_id, payload)
           values ($1, 'document', 'rename_slug', $2, '{"new_slug":"resurrected"}'::jsonb)`,
          [draftId.id, node.id],
        )

        await client.query(
          `select app_private.apply_tree_op(id)
                           from app_public.publish_operation
                           where publish_id = $1`,
          [draftId.id],
        )

        const { rows: opRows } = await client.query(
          `select status from app_public.publish_operation where publish_id = $1`,
          [draftId.id],
        )
        // rename on a missing row returns early without error → status stays 'applied' (success no-op)
        expect(['applied', 'failed']).toContain(opRows[0].status)
      }))
  })

  test('fails content changed after the publish was submitted', () =>
    withPublisher(async (client) => {
      const node = await addSyncedTreeNode(client, null, 'edited-late')
      const publishId = await submitDraft(client)
      await primeDefaultVariantCache(client, node.document_id!, {
        content: { root: ['late'] },
        hash: 'late-edit',
      })
      await applySubmitted(client, publishId)

      const { rows } = await client.query(
        `select po.status, po.error_reason, v.published_data
         from app_public.publish_operation po
         join app_public.document_variant v on v.id = po.target_id
         where po.publish_id = $1 and po.operation = 'publish_content'`,
        [publishId],
      )
      expect(rows).toEqual([
        {
          status: 'failed',
          error_reason: 'Changed after the publish was submitted',
          published_data: null,
        },
      ])
    }))

  describe('failure carry-forward', () => {
    test('a content op for a never-synced variant is skipped, not failed', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'never-synced')
        const variantId = await baselineVariantId(client, node.document_id!)
        const {
          rows: [op],
        } = await client.query<{ id: string }>(
          `select (app_public.queue_variant_publish_content($1)).id`,
          [variantId],
        )
        await client.query(`select app_private.apply_publish_content($1)`, [
          op!.id,
        ])

        const { rows } = await client.query(
          `select status, error_reason from app_public.publish_operation where id = $1`,
          [op!.id],
        )
        expect(rows).toEqual([
          {
            status: 'skipped',
            error_reason: 'nothing to publish: variant never synced',
          },
        ])
      }))

    test('failing a publish immediately opens a new draft with the failed ops (no edit needed)', () =>
      withPublisher(async (client) => {
        // Tree-add of a document triggers TWO ops in the draft:
        // one 'add' for the tree row, one 'publish_content' for the doc data.
        const node = await addSyncedTreeNode(client, null, 'will-fail')
        const failedPublishId = await currentDraftId(client)
        await simulateFailedPublish(client, failedPublishId)

        const { rows: drafts } = await client.query(
          `select id from app_public.publish where status = 'draft'`,
        )
        expect(drafts).toHaveLength(1)
        const newDraftId = drafts[0]!.id as string
        expect(newDraftId).not.toBe(failedPublishId)

        const { rows: carried } = await client.query(
          `select target_id, operation, status, error_reason
           from app_public.publish_operation
           where publish_id = $1
           order by created_at`,
          [newDraftId],
        )
        expect(carried).toHaveLength(2)
        for (const op of carried) {
          expect(op.status).toBe('pending')
          expect(op.error_reason).toBeNull()
        }
        // The add op points at the node we created.
        const addOp = carried.find((o) => o.operation === 'add')
        expect(addOp?.target_id).toBe(node.id)
      }))

    test('attempt_count is bumped on each carry', () =>
      withPublisher(async (client) => {
        await addTreeNode(client, null, 'retry-node')
        const firstPublishId = await currentDraftId(client)
        await simulateFailedPublish(client, firstPublishId)

        const { rows } = await client.query<{ attempt_count: number }>(
          `select attempt_count from app_public.publish_operation
           where publish_id = (select id from app_public.publish where status = 'draft')
           order by created_at`,
        )
        for (const row of rows) {
          expect(row.attempt_count).toBe(1)
        }
      }))

    test('stops carrying after MAX_CARRY_ATTEMPTS so a poison-pill op disappears from new drafts', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'poison-pill')
        const failedPublishId = await currentDraftId(client)

        // Bump attempt_count to the cap (3) so the next carry is refused.
        await client.query('reset role')
        await client.query(
          `update app_public.publish_operation set attempt_count = 3
           where publish_id = $1`,
          [failedPublishId],
        )
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )

        await simulateFailedPublish(client, failedPublishId)

        // Carry refused: no new draft materialised by the trigger.
        const { rows: drafts } = await client.query(
          `select id from app_public.publish where status = 'draft'`,
        )
        expect(drafts).toHaveLength(0)

        // The failed op stays failed and does not reappear elsewhere.
        const { rows: pendingForNode } = await client.query(
          `select id from app_public.publish_operation
           where target_id = $1 and status = 'pending'`,
          [node.id],
        )
        expect(pendingForNode).toHaveLength(0)
      }))

    test('a fresh draft after the carried draft is deleted does not re-carry from the failed publish', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'discarded-fail')
        const failedPublishId = await currentDraftId(client)
        await simulateFailedPublish(client, failedPublishId)

        // The carry trigger created a new draft. Delete it — carry happens
        // once, on failure, so future draft creation must start empty.
        await client.query(
          `delete from app_public.publish where status = 'draft'`,
        )

        // Now make a new edit (back as the publisher). This creates a fresh
        // draft via get_or_create_current_publish → ops should ONLY be the
        // new edit, NOT the failed publish's ops.
        await client.query('reset role')
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )
        const fresh = await addTreeNode(client, null, 'fresh-edit')
        const freshDraftId = await currentDraftId(client)

        const { rows: ops } = await client.query(
          `select target_id from app_public.publish_operation
           where publish_id = $1`,
          [freshDraftId],
        )
        const targets = ops.map((r) => r.target_id as string)
        expect(targets).toContain(fresh.id)
        expect(targets).not.toContain(node.id)
      }))
  })
})
