import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { becomeUser, withRootDb } from '../../helpers/pg-session.js'
import { currentDraftId, withPublisher } from '../../helpers/publish.js'
import {
  addSyncedTreeNode,
  addTreeFolder,
  addTreeNode,
  createDocumentWithContent,
  primeDefaultVariantCache,
} from '../../helpers/tree.js'

async function listOps(client: PoolClient, publishId: string) {
  const { rows } = await client.query(
    `select tree, operation, target_id, payload, expected_prior_state, status
     from app_public.publish_operation
     where publish_id = $1
     order by created_at`,
    [publishId],
  )
  return rows
}

describe('publish triggers', () => {
  describe('document_tree', () => {
    test('insert records an add op + auto-queues publish_content for the new doc', () =>
      withPublisher(async (client) => {
        const node = await addSyncedTreeNode(client, null, 'about')
        const publishId = await currentDraftId(client)

        const ops = await listOps(client, publishId)
        const addOp = ops.find((o) => o.operation === 'add')
        expect(addOp).toBeDefined()
        expect(addOp).toMatchObject({
          tree: 'document',
          target_id: node.id,
          status: 'pending',
        })
        expect(addOp!.payload).toMatchObject({
          slug: 'about',
          node_type: 'document',
        })

        const contentOp = ops.find((o) => o.operation === 'publish_content')
        expect(contentOp).toBeDefined()
        const { rows: variantRows } = await client.query<{ id: string }>(
          `select id from app_public.document_variant
           where id = app_private.baseline_variant_id($1)`,
          [addOp!.payload.document_id],
        )
        expect(contentOp!.target_id).toBe(variantRows[0]!.id)
      }))

    test('insert of a never-synced doc defers publish_content to its first sync', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'unsynced')
        const publishId = await currentDraftId(client)
        const contentOps = async () =>
          (await listOps(client, publishId)).filter(
            (o) => o.operation === 'publish_content',
          )
        expect(await contentOps()).toEqual([])

        await primeDefaultVariantCache(client, node.document_id!)
        expect(await contentOps()).toHaveLength(1)
      }))

    test('insert for a document with zero variants skips publish_content instead of violating target_id NOT NULL', () =>
      withPublisher(async (client) => {
        // A bare document row (no create_document_with_content) has no
        // baseline variant, so baseline_variant_id returns null.
        const documentId = (
          await client.query<{ id: string }>(
            `insert into app_public.document (id) values (uuidv7()) returning id`,
          )
        ).rows[0]!.id

        const {
          rows: [node],
        } = await client.query<{ id: string }>(
          `select id from app_public.add_tree_node(null, 'no-variant', $1, 'a0', '', null, 'document')`,
          [documentId],
        )

        const publishId = await currentDraftId(client)
        const ops = await listOps(client, publishId)
        const addOp = ops.find(
          (o) => o.operation === 'add' && o.target_id === node!.id,
        )
        expect(addOp).toBeDefined()
        expect(ops.some((o) => o.operation === 'publish_content')).toBe(false)
      }))

    test('slug rename records rename_slug with expected_prior_state', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'about')
        await client.query(
          `select app_public.rename_tree_node_slug($1, 'overview')`,
          [node.id],
        )

        const publishId = await currentDraftId(client)
        const ops = await listOps(client, publishId)
        const rename = ops.find((o) => o.operation === 'rename_slug')
        expect(rename).toBeDefined()
        expect(rename!.payload).toMatchObject({ new_slug: 'overview' })
        expect(rename!.expected_prior_state).toMatchObject({ slug: 'about' })
      }))

    test('multiple renames on the same target produce ONE op with the latest payload', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'first')
        await client.query(
          `select app_public.rename_tree_node_slug($1, 'second')`,
          [node.id],
        )
        await client.query(
          `select app_public.rename_tree_node_slug($1, 'third')`,
          [node.id],
        )

        const publishId = await currentDraftId(client)
        const renameOps = (await listOps(client, publishId)).filter(
          (o) => o.operation === 'rename_slug',
        )
        expect(renameOps).toHaveLength(1)
        expect(renameOps[0].payload).toMatchObject({ new_slug: 'third' })
      }))

    test('move records move op with old/new parent', () =>
      withPublisher(async (client) => {
        const a = await addTreeNode(client, null, 'a')
        const b = await addTreeNode(client, null, 'b')
        const child = await addTreeNode(client, a.id, 'child')
        await client.query(`select app_public.move_tree_node($1, $2)`, [
          child.id,
          b.id,
        ])

        const publishId = await currentDraftId(client)
        const moveOps = (await listOps(client, publishId)).filter(
          (o) => o.operation === 'move' && o.target_id === child.id,
        )
        expect(moveOps).toHaveLength(1)
        expect(moveOps[0].payload).toMatchObject({ new_parent_id: b.id })
        expect(moveOps[0].expected_prior_state).toMatchObject({
          parent_id: a.id,
        })
      }))

    test('folder move = ONE move op (descendants follow at apply time)', () =>
      withPublisher(async (client) => {
        const folder = await addTreeFolder(client, null, 'archive')
        const otherFolder = await addTreeFolder(client, null, 'live')
        // 5 docs under folder
        for (let i = 0; i < 5; i++) {
          await addTreeNode(client, folder.id, `doc-${i}`)
        }
        const publishId = await currentDraftId(client)
        const beforeOps = await listOps(client, publishId)
        const beforeMoveCount = beforeOps.filter(
          (o) => o.operation === 'move',
        ).length

        await client.query(`select app_public.move_tree_node($1, $2)`, [
          folder.id,
          otherFolder.id,
        ])

        const afterOps = await listOps(client, publishId)
        const newMoves = afterOps.filter((o) => o.operation === 'move')
        expect(newMoves.length).toBe(beforeMoveCount + 1)
        expect(newMoves.find((m) => m.target_id === folder.id)).toBeDefined()
      }))

    test('delete on a target marks earlier pending ops on same target as skipped', () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'temp')
        await client.query(
          `update app_public.document_tree set name = 'Renamed' where id = $1`,
          [node.id],
        )

        await client.query(`select app_public.delete_tree_node($1)`, [node.id])

        const publishId = await currentDraftId(client)
        const ops = await listOps(client, publishId)
        const targetOps = ops.filter((o) => o.target_id === node.id)

        // The add was for a fresh target, so the add+delete should both be skipped
        // (delete supersedes earlier ops; add+delete in same publish = no-op).
        const addOp = targetOps.find((o) => o.operation === 'add')
        expect(addOp?.status).toBe('skipped')
        const deleteOp = targetOps.find((o) => o.operation === 'delete')
        // Either no delete op (because add+delete cancelled) OR delete present but the add is skipped.
        // Implementation choice: when add exists and delete is appended, both are skipped and no new delete is recorded.
        expect(deleteOp).toBeUndefined()
      }))

    test('delete of a non-newly-added target keeps the delete and skips other ops', () =>
      withPublisher(async (client) => {
        // First, fake-publish: insert directly via the add-op trigger path and then "apply"
        // by marking ops applied, so the add isn't pending anymore.
        const node = await addTreeNode(client, null, 'existing')
        const publishId = await currentDraftId(client)
        await client.query('RESET role')
        await client.query(
          `update app_public.publish_operation
           set status = 'applied'
           where publish_id = $1 and target_id = $2`,
          [publishId, node.id],
        )
        await client.query(
          `update app_public.publish set status = 'applied' where id = $1`,
          [publishId],
        )
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )

        // Now do some metadata change + delete in a new draft publish.
        await client.query(
          `update app_public.document_tree set name = 'Renamed' where id = $1`,
          [node.id],
        )
        await client.query(`select app_public.delete_tree_node($1)`, [node.id])

        const { rows: drafts } = await client.query(
          `select id from app_public.publish where status = 'draft' and created_by = $1`,
          ['pub-user'],
        )
        const draftId = drafts[0]!.id as string
        const ops = await listOps(client, draftId)
        const metaOp = ops.find((o) => o.operation === 'update_metadata')
        const deleteOp = ops.find((o) => o.operation === 'delete')
        expect(metaOp?.status).toBe('skipped')
        expect(deleteOp?.status).toBe('pending')
      }))
  })

  describe('lifecycle', () => {
    test('first edit auto-creates a draft publish for the user', () =>
      withPublisher(async (client) => {
        await addTreeNode(client, null, 'first')
        const {
          rows: [draft],
        } = await client.query(
          `select * from app_public.publish where status = 'draft' and created_by = 'pub-user'`,
        )
        expect(draft).toBeDefined()
        expect(draft.status).toBe('draft')
      }))

    test('only one draft publish per user (UNIQUE index)', () =>
      withPublisher(async (client) => {
        await client.query(`select app_public.current_draft_publish()`)
        await client.query(`select app_public.current_draft_publish()`)
        const { rows } = await client.query(
          `select count(*)::int as n from app_public.publish where status = 'draft' and created_by = 'pub-user'`,
        )
        expect(rows[0].n).toBe(1)
      }))

    test("editing the default variant's content_hash auto-queues a publish_content op (dedup'd across edits)", () =>
      withPublisher(async (client) => {
        const node = await addTreeNode(client, null, 'auto-content')

        await client.query(
          `update app_public.document_variant
           set data = $1, content_hash = 'edit-1-hash'
           where id = app_private.baseline_variant_id($2)`,
          [Buffer.from('edit-1'), node.document_id],
        )
        await client.query(
          `update app_public.document_variant
           set data = $1, content_hash = 'edit-2-hash'
           where id = app_private.baseline_variant_id($2)`,
          [Buffer.from('edit-2'), node.document_id],
        )

        const publishId = await currentDraftId(client)
        const { rows: variantRows } = await client.query<{ id: string }>(
          `select id from app_public.document_variant
           where id = app_private.baseline_variant_id($1)`,
          [node.document_id],
        )
        const variantId = variantRows[0]!.id
        const ops = await listOps(client, publishId)
        const contentOps = ops.filter(
          (o) => o.operation === 'publish_content' && o.target_id === variantId,
        )
        expect(contentOps).toHaveLength(1)
        expect(contentOps[0].status).toBe('pending')
      }))

    test('editing content_hash on an orphan default variant (no tree row) does NOT queue a publish_content op', () =>
      withPublisher(async (client) => {
        const documentId = await createDocumentWithContent(client, 'orphan')
        await client.query(
          `update app_public.document_variant
           set data = $1, content_hash = 'edited-orphan-hash'
           where id = app_private.baseline_variant_id($2)`,
          [Buffer.from('edited-orphan'), documentId],
        )

        const { rows } = await client.query(
          `select count(*)::int as n from app_public.publish_operation po
           join app_public.document_variant v on v.id = po.target_id
           where v.document_id = $1 and po.operation = 'publish_content'`,
          [documentId],
        )
        expect(rows[0].n).toBe(0)
      }))

    test('queue_publish_content adds a publish_content op against the default variant', () =>
      withPublisher(async (client) => {
        const documentId = await createDocumentWithContent(client, 'content')
        await client.query(`select app_public.queue_publish_content($1)`, [
          documentId,
        ])

        const publishId = await currentDraftId(client)
        const { rows: variantRows } = await client.query<{ id: string }>(
          `select id from app_public.document_variant
           where id = app_private.baseline_variant_id($1)`,
          [documentId],
        )
        const ops = await listOps(client, publishId)
        const contentOp = ops.find((o) => o.operation === 'publish_content')
        expect(contentOp).toBeDefined()
        expect(contentOp!.target_id).toBe(variantRows[0]!.id)
      }))

    test('two users editing in sequence land on the SAME global draft, ops carry distinct created_by', () =>
      withRootDb(async (client) => {
        await becomeUser(
          client,
          'editor-a',
          'a@test.com',
          'Editor A',
          'publisher',
        )
        await addTreeNode(client, null, 'page-a')

        await client.query('RESET role')
        await becomeUser(
          client,
          'editor-b',
          'b@test.com',
          'Editor B',
          'publisher',
        )
        await addTreeNode(client, null, 'page-b')

        const { rows: drafts } = await client.query(
          `select id, created_by from app_public.publish where status = 'draft'`,
        )
        expect(drafts).toHaveLength(1)
        expect(drafts[0].created_by).toBe('editor-a')

        const { rows: ops } = await client.query(
          `select created_by, payload from app_public.publish_operation
           where publish_id = $1 and operation = 'add'`,
          [drafts[0].id],
        )
        const authors = ops.map((o) => o.created_by).toSorted()
        expect(authors).toEqual(['editor-a', 'editor-b'])
      }))
  })
})
