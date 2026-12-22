import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { asOwner, withOwner, withUser } from '../helpers/pg-session.js'
import {
  baselineVariantId,
  currentDraftId,
  publishVariant,
  submitAndApplyDraft,
  withPublisher,
} from '../helpers/publish.js'
import {
  applyPendingTreeOps,
  deleteTreeNode,
  draftCount,
  getDeletedAt,
  makePage,
  makeSymbol,
  makeTemplate,
  nodeOps,
  orphanRows,
  orphanWithMissingParent,
  publishedData,
  publishedRow,
  treeRow,
} from '../helpers/restore.js'
import {
  addTreeFolder,
  addTreeNode,
  addTypedTreeFolder,
  createDocumentWithContent,
  createSyncedVariant,
  moveTreeNode,
  primeDefaultVariantCache,
} from '../helpers/tree.js'

describe('orphan tracking', () => {
  test('marks the wrapped document as orphaned when its tree node is deleted', () =>
    withUser(async (client) => {
      const node = await addTreeNode(client, null, 'orphan-me')
      expect(await getDeletedAt(client, node.document_id!)).toBeNull()

      await deleteTreeNode(client, node.id)

      expect(await getDeletedAt(client, node.document_id!)).not.toBeNull()
    }))

  test('clears the orphan marker when the document is re-linked to a new node', () =>
    withUser(async (client) => {
      const node = await addTreeNode(client, null, 'relink-me')
      const documentId = node.document_id!

      await deleteTreeNode(client, node.id)
      expect(await getDeletedAt(client, documentId)).not.toBeNull()

      await addTreeNode(client, null, 'relinked', 'a0', documentId)

      expect(await getDeletedAt(client, documentId)).toBeNull()
    }))

  test('does not mark a document still referenced by another tree node', () =>
    withUser(async (client) => {
      const first = await addTreeNode(client, null, 'first-ref')
      const documentId = first.document_id!
      const { rows } = await client.query<{ id: string }>(
        `select id from app_public.add_symbol_node(null, 'second-ref', 'symbol', $1)`,
        [documentId],
      )

      await deleteTreeNode(client, first.id)
      expect(await getDeletedAt(client, documentId)).toBeNull()

      await client.query('select app_public.delete_symbol_node($1)', [
        rows[0]!.id,
      ])
      expect(await getDeletedAt(client, documentId)).not.toBeNull()
    }))

  test('marks every wrapped document when a folder subtree is deleted', () =>
    withUser(async (client) => {
      const folder = await addTreeFolder(client, null, 'Section')
      const childA = await addTreeNode(client, folder.id, 'child-a')
      const childB = await addTreeNode(client, folder.id, 'child-b')

      await deleteTreeNode(client, folder.id)

      expect(await getDeletedAt(client, childA.document_id!)).not.toBeNull()
      expect(await getDeletedAt(client, childB.document_id!)).not.toBeNull()
    }))

  test('orphaned_documents surfaces deleted docs with last-known identity', () =>
    withUser(async (client) => {
      const { documentId, nodeId } = await makePage(client, 'gone', 'Gone Page')

      await deleteTreeNode(client, nodeId)

      const { rows } = await client.query(
        `select * from app_public.orphaned_documents() where document_id = $1`,
        [documentId],
      )
      expect(rows).toHaveLength(1)
      expect(rows[0]!.node_id).toBe(nodeId)
      expect(rows[0]!.last_known_name).toBe('Gone Page')
      expect(rows[0]!.last_known_slug_path).toBe('gone')
      expect(rows[0]!.tree).toBe('document')
      expect(rows[0]!.was_published).toBe(false)
      expect(rows[0]!.source_kind).toBe('add')
    }))

  test('orphaned_documents surfaces a deleted symbol (node_type "symbol" must not break the document_tree_node_type cast)', () =>
    withUser(async (client) => {
      const { documentId, nodeId } = await makeSymbol(client, 'gone-sym', {
        name: 'Gone Symbol',
      })

      await client.query(`select app_public.delete_symbol_node($1)`, [nodeId])

      const { rows } = await client.query(
        `select * from app_public.orphaned_documents() where document_id = $1`,
        [documentId],
      )
      expect(rows).toHaveLength(1)
      expect(rows[0]!.node_id).toBe(nodeId)
      expect(rows[0]!.last_known_name).toBe('Gone Symbol')
      expect(rows[0]!.tree).toBe('symbol')
    }))

  test('document_deleted_name names trashed symbols and templates, and is null while a node holds them or without content_read', () =>
    withPublisher(async (client) => {
      const symbol = await makeSymbol(client, 'named-sym', {
        name: 'Named Symbol',
      })
      const template = await makeTemplate(client, 'named-tpl', {
        name: 'Named Template',
      })
      const deletedNames = async () =>
        (
          await client.query(
            `select app_public.document_deleted_name(d) as name from app_public.document d
             where d.id = any($1) order by array_position($1, d.id)`,
            [[symbol.documentId, template.documentId]],
          )
        ).rows.map((row) => row.name)

      expect(await deletedNames()).toEqual([null, null])
      await client.query(`select app_public.delete_symbol_node($1)`, [
        symbol.nodeId,
      ])
      await client.query(`select app_public.delete_template_node($1)`, [
        template.nodeId,
      ])
      expect(await deletedNames()).toEqual(['Named Symbol', 'Named Template'])

      const {
        rows: [row],
      } = await client.query(
        `select to_jsonb(d) as doc from app_public.document d where d.id = $1`,
        [symbol.documentId],
      )
      await client.query(
        `select set_config('jwt.claims.permissions', '', true)`,
      )
      const { rows } = await client.query(
        `select app_public.document_deleted_name(jsonb_populate_record(null::app_public.document, $1)) as name`,
        [row.doc],
      )
      expect(rows[0]!.name).toBeNull()
    }))

  test('orphaned_documents surfaces a deleted template (from the audit log) and it restores without ever becoming publishable', () =>
    withPublisher(async (client) => {
      const { documentId, nodeId } = await makeTemplate(client, 'gone-tpl', {
        name: 'Gone Template',
      })

      await client.query(`select app_public.delete_template_node($1)`, [nodeId])

      const { rows } = await client.query(
        `select * from app_public.orphaned_documents() where document_id = $1`,
        [documentId],
      )
      expect(rows).toHaveLength(1)
      expect(rows[0]!.node_id).toBe(nodeId)
      expect(rows[0]!.tree).toBe('template')
      expect(rows[0]!.last_known_name).toBe('Gone Template')
      expect(rows[0]!.last_known_slug_path).toBe('gone-tpl')
      expect(rows[0]!.was_published).toBe(false)

      const { rows: restored } = await client.query(
        `select * from app_public.restore_deleted_template_node($1)`,
        [nodeId],
      )
      expect(restored[0]!.id).toBe(nodeId)
      expect(await treeRow(client, 'template_tree', nodeId)).not.toBeNull()
      expect(await getDeletedAt(client, documentId)).toBeNull()

      const { rows: pubOps } = await client.query(
        `select id from app_public.publish_operation where target_id = $1`,
        [nodeId],
      )
      expect(pubOps).toHaveLength(0)
    }))
})

describe('add → mutate → delete (never published) folds final state onto skipped add', () => {
  test('document tree: skipped add payload reflects post-update_metadata/rename state', () =>
    withPublisher(async (client) => {
      const { nodeId } = await makePage(client, 'v1-slug', 'V1')

      await asOwner(client, () =>
        client.query(
          `update app_public.document_tree set name = 'V2', type = 'article' where id = $1`,
          [nodeId],
        ),
      )
      await client.query(
        `select app_public.rename_tree_node_slug($1, 'v2-slug')`,
        [nodeId],
      )
      await client.query(`select app_public.delete_tree_node($1)`, [nodeId])

      const ops = await nodeOps(client, nodeId)
      const add = ops.find((o) => o.operation === 'add')
      expect(add?.status).toBe('skipped')
      expect(ops.find((o) => o.operation === 'delete')).toBeUndefined()
      expect(add?.payload['name']).toBe('V2')
      expect(add?.payload['type']).toBe('article')
      expect(add?.payload['slug']).toBe('v2-slug')
    }))

  test('symbol tree: skipped add payload reflects post-rename state', () =>
    withPublisher(async (client) => {
      const { nodeId } = await makeSymbol(client, 'sym-v1', { name: 'Sym V1' })

      await client.query(
        `select app_public.rename_symbol_node_name($1, 'Sym V2')`,
        [nodeId],
      )
      await client.query(
        `select app_public.rename_symbol_node_slug($1, 'sym-v2')`,
        [nodeId],
      )
      await client.query(`select app_public.delete_symbol_node($1)`, [nodeId])

      const ops = await nodeOps(client, nodeId)
      const add = ops.find((o) => o.operation === 'add')
      expect(add?.status).toBe('skipped')
      expect(ops.find((o) => o.operation === 'delete')).toBeUndefined()
      expect(add?.payload['name']).toBe('Sym V2')
      expect(add?.payload['slug']).toBe('sym-v2')
    }))
})

describe('restore deleted tree items (never published)', () => {
  test('document: re-creates the node with its original id and clears the orphan marker', () =>
    withPublisher(async (client) => {
      const { documentId, nodeId } = await makePage(client, 'p1', 'P1')

      await deleteTreeNode(client, nodeId)
      expect(await treeRow(client, 'document_tree', nodeId)).toBeNull()

      const { rows } = await client.query(
        `select * from app_public.restore_deleted_tree_node($1)`,
        [nodeId],
      )
      expect(rows[0]!.id).toBe(nodeId)
      expect(rows[0]!.slug).toBe('p1')
      expect(rows[0]!.name).toBe('P1')
      expect(rows[0]!.document_id).toBe(documentId)
      expect(await getDeletedAt(client, documentId)).toBeNull()

      const ops = await nodeOps(client, nodeId)
      expect(ops.find((o) => o.operation === 'add')?.status).toBe('pending')
      expect(ops.find((o) => o.operation === 'delete')).toBeUndefined()
    }))

  test('document: restores a recursively-deleted folder subtree as a unit', () =>
    withPublisher(async (client) => {
      const folder = await addTreeFolder(client, null, 'Section')
      const childA = await addTreeNode(client, folder.id, 'child-a')
      const childB = await addTreeNode(client, folder.id, 'child-b')

      await deleteTreeNode(client, folder.id)
      await client.query(`select app_public.restore_deleted_tree_node($1)`, [
        folder.id,
      ])

      expect(await treeRow(client, 'document_tree', folder.id)).not.toBeNull()
      expect(await treeRow(client, 'document_tree', childA.id)).not.toBeNull()
      expect(await treeRow(client, 'document_tree', childB.id)).not.toBeNull()

      const { rows } = await client.query<{ slug: string | null }>(
        `select slug from app_public.fetch_subtree($1) order by sort_path`,
        [folder.id],
      )
      expect(
        rows
          .map((r) => r.slug)
          .filter(Boolean)
          .toSorted(),
      ).toEqual(['child-a', 'child-b'])
    }))

  test('document: errors when the original parent is gone and no target is given', () =>
    withPublisher(async (client) => {
      const child = await orphanWithMissingParent(client)

      await expect(
        client.query(`select app_public.restore_deleted_tree_node($1)`, [
          child.id,
        ]),
      ).rejects.toThrow(/no longer exists/u)
    }))

  test('document: restore_to_root re-homes an orphan at the top level when its parent is gone', () =>
    withPublisher(async (client) => {
      const child = await orphanWithMissingParent(client)

      const { rows } = await client.query<{
        id: string
        parent_id: string | null
      }>(
        `select id, parent_id from app_public.restore_deleted_tree_node($1, null, null, true)`,
        [child.id],
      )
      expect(rows[0]!.id).toBe(child.id)
      expect(rows[0]!.parent_id).toBeNull()
    }))

  test('symbol: re-creates the symbol node and clears the orphan marker', () =>
    withPublisher(async (client) => {
      const { documentId, nodeId } = await makeSymbol(client, 'sym', {
        name: 'Sym',
      })

      await client.query(`select app_public.delete_symbol_node($1)`, [nodeId])
      expect(await treeRow(client, 'symbol_tree', nodeId)).toBeNull()

      const { rows } = await client.query(
        `select * from app_public.restore_deleted_symbol_node($1)`,
        [nodeId],
      )
      expect(rows[0]!.id).toBe(nodeId)
      expect(rows[0]!.document_id).toBe(documentId)
      expect(await getDeletedAt(client, documentId)).toBeNull()
    }))

  test('template: re-creates the node from its deletion audit entry', () =>
    withPublisher(async (client) => {
      const { documentId, nodeId } = await makeTemplate(client, 'tmpl', {
        name: 'Tmpl',
      })

      await client.query(`select app_public.delete_template_node($1)`, [nodeId])
      expect(await treeRow(client, 'template_tree', nodeId)).toBeNull()

      const { rows } = await client.query(
        `select * from app_public.restore_deleted_template_node($1)`,
        [nodeId],
      )
      expect(rows[0]!.id).toBe(nodeId)
      expect(rows[0]!.slug).toBe('tmpl')
      expect(rows[0]!.name).toBe('Tmpl')
      expect(rows[0]!.document_id).toBe(documentId)
      expect(await getDeletedAt(client, documentId)).toBeNull()
    }))
})

describe('restore after a published delete', () => {
  test('rebuilds the published_tree row from the deleted subtree snapshot', () =>
    withPublisher(async (client) => {
      const { documentId, nodeId } = await makePage(client, 'live', 'Live')

      await applyPendingTreeOps(client)
      expect(await publishedRow(client, nodeId)).not.toBeNull()

      await deleteTreeNode(client, nodeId)
      await applyPendingTreeOps(client)
      expect(await publishedRow(client, nodeId)).toBeNull()

      const { rows: del } = await client.query<{ has_snapshot: boolean }>(
        `select deleted_subtree_snapshot is not null as has_snapshot
         from app_public.publish_operation
         where target_id = $1 and operation = 'delete'`,
        [nodeId],
      )
      expect(del[0]!.has_snapshot).toBe(true)
      expect(await getDeletedAt(client, documentId)).not.toBeNull()

      await client.query(`select app_public.restore_deleted_tree_node($1)`, [
        nodeId,
      ])
      expect(await treeRow(client, 'document_tree', nodeId)).not.toBeNull()

      await applyPendingTreeOps(client)
      expect(await publishedRow(client, nodeId)).not.toBeNull()
    }))

  test('takes every variant of a page offline and brings those that were live back', () =>
    withPublisher(async (client) => {
      const { documentId, nodeId } = await makePage(client, 'seasonal')
      await primeDefaultVariantCache(client, documentId)
      const baseline = await baselineVariantId(client, documentId)
      const winter = await createSyncedVariant(client, documentId, 'Winter')
      const retired = await createSyncedVariant(client, documentId, 'Retired')
      await publishVariant(client, winter)
      await publishVariant(client, retired)
      await submitAndApplyDraft(client)
      await client.query(`select app_public.queue_variant_unpublish($1)`, [
        retired,
      ])
      await submitAndApplyDraft(client)
      const live = () =>
        Promise.all(
          [baseline, winter, retired].map(
            async (id) => (await publishedData(client, id)) !== null,
          ),
        )
      expect(await live()).toEqual([true, true, false])

      await deleteTreeNode(client, nodeId)
      await submitAndApplyDraft(client)
      expect(await live()).toEqual([false, false, false])

      await client.query(`select app_public.restore_deleted_tree_node($1)`, [
        nodeId,
      ])
      await submitAndApplyDraft(client)
      expect(await live()).toEqual([true, true, false])
    }))

  test.each([
    ['page', makePage, 'delete_tree_node', 'restore_deleted_tree_node'],
    ['symbol', makeSymbol, 'delete_symbol_node', 'restore_deleted_symbol_node'],
  ] as const)(
    'keeps a %s offline that was unpublished before its deletion',
    (_, make, remove, restore) =>
      withPublisher(async (client) => {
        const { documentId, nodeId } = await make(client, 'retired')
        await primeDefaultVariantCache(client, documentId)
        const baseline = await baselineVariantId(client, documentId)
        await publishVariant(client, baseline)
        await submitAndApplyDraft(client)
        await client.query(`select app_public.queue_variant_unpublish($1)`, [
          baseline,
        ])
        await submitAndApplyDraft(client)

        await client.query(`select app_public.${remove}($1)`, [nodeId])
        await submitAndApplyDraft(client)
        await client.query(`select app_public.${restore}($1)`, [nodeId])
        await submitAndApplyDraft(client)

        expect(await publishedData(client, baseline)).toBeNull()
      }),
  )

  test('republishes symbol content after a published delete + restore', () =>
    withPublisher(async (client) => {
      const { documentId, nodeId } = await makeSymbol(client, 'restore-content')
      await primeDefaultVariantCache(client, documentId, { hash: 'rc-h1' })

      // Publish the symbol so its content goes live.
      await submitAndApplyDraft(client)
      expect(await publishedData(client, documentId)).not.toBeNull()

      // Delete + publish the deletion: published_data is cleared.
      await client.query(`select app_public.delete_symbol_node($1)`, [nodeId])
      await submitAndApplyDraft(client)
      expect(await publishedData(client, documentId)).toBeNull()

      // Restore re-queues publish_content (current_content is still intact).
      await client.query(`select app_public.restore_deleted_symbol_node($1)`, [
        nodeId,
      ])
      const { rows: queued } = await client.query<{ status: string }>(
        `select status from app_public.publish_operation
         where tree = 'symbol' and operation = 'publish_content'
           and target_id = $1 and status = 'pending'`,
        [documentId],
      )
      expect(queued).toHaveLength(1)

      // Publishing the restore brings the content back live.
      await submitAndApplyDraft(client)
      expect(await publishedData(client, documentId)).not.toBeNull()
    }))
})

describe('delete after a restore', () => {
  test('unpublishes a restored live page', () =>
    withPublisher(async (client) => {
      const { nodeId } = await makePage(client, 'live-again')
      await submitAndApplyDraft(client)

      await deleteTreeNode(client, nodeId)
      await client.query(`select app_public.restore_deleted_tree_node($1)`, [
        nodeId,
      ])
      await deleteTreeNode(client, nodeId)
      await submitAndApplyDraft(client)
      expect(await publishedRow(client, nodeId)).toBeNull()
    }))
})

describe('selective revert', () => {
  test('revert_publish_operation reverts an applied rename_slug to the prior slug', () =>
    withPublisher(async (client) => {
      const { documentId, nodeId } = await makePage(client, 'orig-slug', 'N')
      await primeDefaultVariantCache(client, documentId, {
        content: { root: [] },
        hash: 'h0',
      })

      await submitAndApplyDraft(client)
      await client.query(
        `select app_public.rename_tree_node_slug($1, 'new-slug')`,
        [nodeId],
      )
      await submitAndApplyDraft(client)

      const { rows: opRows } = await client.query<{
        id: string
        before_tree_state: { slug: string }
      }>(
        `select id, before_tree_state from app_public.publish_operation
         where target_id = $1 and operation = 'rename_slug'`,
        [nodeId],
      )
      expect(opRows[0]!.before_tree_state.slug).toBe('orig-slug')

      await client.query(`select app_public.revert_publish_operation($1)`, [
        opRows[0]!.id,
      ])

      const row = await treeRow(client, 'document_tree', nodeId)
      expect(row!.slug).toBe('orig-slug')
    }))

  test('revert_symbol_publish_operation restores the prior name and icon', () =>
    withPublisher(async (client) => {
      const { nodeId } = await makeSymbol(client, 'iconic', { name: 'Before' })
      const update = (name: string | null, icon: string) =>
        client.query(`select app_public.update_symbol_node($1, $2, null, $3)`, [
          nodeId,
          name,
          icon,
        ])
      await update(null, 'star')
      await submitAndApplyDraft(client)
      await update('After', 'heart')
      await submitAndApplyDraft(client)

      const { rows: ops } = await client.query<{ id: string }>(
        `select id from app_public.publish_operation
         where target_id = $1 and operation = 'update_metadata' and status = 'applied'`,
        [nodeId],
      )
      await client.query(
        `select app_public.revert_symbol_publish_operation($1)`,
        [ops[0]!.id],
      )

      const { rows } = await client.query(
        `select name, icon from app_public.symbol_tree where id = $1`,
        [nodeId],
      )
      expect(rows[0]).toEqual({ name: 'Before', icon: 'star' })
    }))

  test('restore_document_content rolls a variant back to a prior publish snapshot', () =>
    withPublisher(async (client) => {
      const { documentId } = await makePage(client, 'content', 'C')
      await primeDefaultVariantCache(client, documentId, {
        content: { root: ['v1'] },
        hash: 'h1',
      })

      const draftId = await currentDraftId(client)
      await client.query(
        `select app_private.apply_publish_content(id)
         from app_private.list_pending_publish_ops($1)
         where operation = 'publish_content'`,
        [draftId],
      )

      const { rows: hist } = await client.query<{ id: string }>(
        `select id from app_public.document_publish_history
         where document_id = $1 and action = 'publish'`,
        [documentId],
      )
      expect(hist).toHaveLength(1)

      await client.query(
        `update app_public.document_variant
         set current_content = '{"root":["v2"]}'::jsonb, content_hash = 'h2'
         where id = $1`,
        [documentId],
      )

      await client.query(`select app_public.restore_document_content($1)`, [
        hist[0]!.id,
      ])

      const { rows: variant } = await client.query<{
        current_content: { root: string[] }
      }>(
        `select current_content from app_public.document_variant where id = $1`,
        [documentId],
      )
      expect(variant[0]!.current_content).toEqual({ root: ['v1'] })
    }))
})

async function setupDeletedVariantHistory(client: PoolClient) {
  const docId = await createDocumentWithContent(client, 'seed')
  const {
    rows: [variant],
  } = await client.query<{ id: string }>(
    `select id from app_public.create_document_variant($1, 'Campaign', null, null, null, 'b0')`,
    [docId],
  )
  await client.query(
    `update app_public.document_variant
       set current_content = '{"root":["B1"]}'::jsonb,
           current_metadata = '{}'::jsonb,
           data = $2,
           content_hash = 'hb1'
       where id = $1`,
    [variant!.id, Buffer.from('b-data')],
  )
  const {
    rows: [op],
  } = await client.query<{ id: string }>(
    `select id from app_public.queue_variant_publish_content($1)`,
    [variant!.id],
  )
  await client.query(`select app_private.apply_publish_content($1)`, [op!.id])
  const {
    rows: [hist],
  } = await client.query<{ id: string }>(
    `select id from app_public.document_publish_history
       where document_id = $1 and variant_id = $2 and action = 'publish'`,
    [docId, variant!.id],
  )
  await client.query(`select app_public.delete_document_variant($1)`, [
    variant!.id,
  ])
  const {
    rows: [baseline],
  } = await client.query<{ id: string }>(
    `select app_private.baseline_variant_id($1) as id`,
    [docId],
  )
  return { docId, historyId: hist!.id, baselineId: baseline!.id }
}

describe('restore into a variant when the original was deleted', () => {
  test('throws BL001 when the history entry has no variant and none is chosen', () =>
    withPublisher(async (client) => {
      const { historyId } = await setupDeletedVariantHistory(client)
      await expect(
        client.query(`select app_public.restore_document_content($1)`, [
          historyId,
        ]),
      ).rejects.toMatchObject({ code: 'BL001' })
    }))

  test('restores the content into a chosen variant', () =>
    withPublisher(async (client) => {
      const { historyId, baselineId } = await setupDeletedVariantHistory(client)
      await client.query(`select app_public.restore_document_content($1, $2)`, [
        historyId,
        baselineId,
      ])
      const {
        rows: [variant],
      } = await client.query<{ current_content: { root: string[] } }>(
        `select current_content from app_public.document_variant where id = $1`,
        [baselineId],
      )
      expect(variant!.current_content).toEqual({ root: ['B1'] })
    }))

  test('rejects a variant that belongs to a different document', () =>
    withPublisher(async (client) => {
      const { historyId } = await setupDeletedVariantHistory(client)
      const otherDoc = await createDocumentWithContent(client, 'other')
      const {
        rows: [otherBaseline],
      } = await client.query<{ id: string }>(
        `select app_private.baseline_variant_id($1) as id`,
        [otherDoc],
      )
      await expect(
        client.query(`select app_public.restore_document_content($1, $2)`, [
          historyId,
          otherBaseline!.id,
        ]),
      ).rejects.toThrow(/does not belong/u)
    }))
})

describe('restore with a missing parent (symbols and templates)', () => {
  const missingParent = { code: '23503' }

  test('symbol: errors when the original parent folder is gone', () =>
    withPublisher(async (client) => {
      const folder = await addTypedTreeFolder(
        client,
        'add_symbol_node',
        'sym-section',
      )
      const { nodeId } = await makeSymbol(client, 'sym-child', {
        parentId: folder,
      })
      await client.query(`select app_public.delete_symbol_node($1)`, [nodeId])
      await client.query(`select app_public.delete_symbol_node($1)`, [folder])

      await expect(
        client.query(`select app_public.restore_deleted_symbol_node($1)`, [
          nodeId,
        ]),
      ).rejects.toMatchObject(missingParent)
    }))

  test('symbol: restore_to_root re-homes the orphan at the top level', () =>
    withPublisher(async (client) => {
      const folder = await addTypedTreeFolder(
        client,
        'add_symbol_node',
        'sym-section',
      )
      const { nodeId } = await makeSymbol(client, 'sym-child', {
        parentId: folder,
      })
      await client.query(`select app_public.delete_symbol_node($1)`, [folder])

      const { rows } = await client.query<{ parent_id: string | null }>(
        `select parent_id from app_public.restore_deleted_symbol_node($1, null, null, true)`,
        [nodeId],
      )
      expect(rows[0]!.parent_id).toBeNull()
    }))

  test('template: errors with the mapped foreign-key code when the parent is gone', () =>
    withPublisher(async (client) => {
      const folder = await addTypedTreeFolder(
        client,
        'add_template_node',
        'tpl-section',
      )
      const { nodeId } = await makeTemplate(client, 'tpl-child', {
        parentId: folder,
      })
      await client.query(`select app_public.delete_template_node($1)`, [nodeId])
      await client.query(`select app_public.delete_template_node($1)`, [folder])

      await expect(
        client.query(`select app_public.restore_deleted_template_node($1)`, [
          nodeId,
        ]),
      ).rejects.toMatchObject({
        ...missingParent,
        message: expect.stringMatching(
          /no longer exists; pass a target parent/u,
        ),
      })
    }))

  test('template: restore_to_root and target parent re-home the orphan', () =>
    withPublisher(async (client) => {
      const folder = await addTypedTreeFolder(
        client,
        'add_template_node',
        'tpl-section',
      )
      const first = await makeTemplate(client, 'tpl-a', { parentId: folder })
      const second = await makeTemplate(client, 'tpl-b', { parentId: folder })
      await client.query(`select app_public.delete_template_node($1)`, [folder])
      const target = await addTypedTreeFolder(
        client,
        'add_template_node',
        'tpl-target',
      )

      const { rows: atRoot } = await client.query<{ parent_id: string | null }>(
        `select parent_id from app_public.restore_deleted_template_node($1, null, null, true)`,
        [first.nodeId],
      )
      expect(atRoot[0]!.parent_id).toBeNull()

      const { rows: inTarget } = await client.query<{
        parent_id: string | null
        slug_path: string
      }>(
        `select parent_id, slug_path from app_public.restore_deleted_template_node($1, $2)`,
        [second.nodeId, target],
      )
      expect(inTarget[0]!.parent_id).toBe(target)
      expect(inTarget[0]!.slug_path).toBe('tpl-target/tpl-b')
    }))
})

describe('folder subtree restore', () => {
  test('template: restores a deleted folder subtree as a unit without touching the publish queue', () =>
    withPublisher(async (client) => {
      const folder = await addTypedTreeFolder(
        client,
        'add_template_node',
        'tpl-root',
      )
      const sub = await addTypedTreeFolder(
        client,
        'add_template_node',
        'tpl-sub',
        folder,
      )
      const first = await makeTemplate(client, 'tpl-1', {
        parentId: sub,
        orderIndex: 'a0',
      })
      const second = await makeTemplate(client, 'tpl-2', {
        parentId: sub,
        orderIndex: 'a1',
      })
      const drafts = await draftCount(client)

      await client.query(`select app_public.delete_template_node($1)`, [folder])
      expect(await getDeletedAt(client, first.documentId)).not.toBeNull()

      await client.query(
        `select app_public.restore_deleted_template_node($1)`,
        [folder],
      )

      const ids = [folder, sub, first.nodeId, second.nodeId]
      const { rows } = await client.query<{ id: string; order_index: string }>(
        `select id, order_index from app_public.template_tree where id = any($1::uuid[])`,
        [ids],
      )
      expect(rows).toHaveLength(4)
      expect(rows.find((r) => r.id === second.nodeId)?.order_index).toBe('a1')
      expect(await getDeletedAt(client, first.documentId)).toBeNull()
      expect(await getDeletedAt(client, second.documentId)).toBeNull()

      const { rows: ops } = await client.query(
        `select id from app_public.publish_operation where target_id = any($1::uuid[])`,
        [ids],
      )
      expect(ops).toHaveLength(0)
      expect(await draftCount(client)).toBe(drafts)
    }))

  test('template: leaves a child deleted on its own earlier in the trash', () =>
    withPublisher(async (client) => {
      const folder = await addTypedTreeFolder(
        client,
        'add_template_node',
        'tpl-keep',
      )
      const earlier = await makeTemplate(client, 'tpl-earlier', {
        parentId: folder,
      })
      const together = await makeTemplate(client, 'tpl-together', {
        parentId: folder,
      })

      await client.query(`select app_public.delete_template_node($1)`, [
        earlier.nodeId,
      ])
      await withOwner(client, async () => {
        await client.query(
          `update app_public.audit_log set created_at = created_at - interval '1 day'
           where entity_id = $1 and action = 'TEMPLATE_DELETED'`,
          [earlier.nodeId],
        )
      })
      await client.query(`select app_public.delete_template_node($1)`, [folder])

      await client.query(
        `select app_public.restore_deleted_template_node($1)`,
        [folder],
      )
      expect(
        await treeRow(client, 'template_tree', together.nodeId),
      ).not.toBeNull()
      expect(await treeRow(client, 'template_tree', earlier.nodeId)).toBeNull()
      expect(await getDeletedAt(client, earlier.documentId)).not.toBeNull()
      expect(await orphanRows(client, [earlier.nodeId])).toHaveLength(1)
    }))

  test('document: leaves a page deleted on its own earlier in the trash', () =>
    withPublisher(async (client) => {
      const folder = await addTreeFolder(client, null, 'Keep')
      const earlier = await addTreeNode(client, folder.id, 'earlier')
      const together = await addTreeNode(client, folder.id, 'together')

      await deleteTreeNode(client, earlier.id)
      await withOwner(client, async () => {
        await client.query(
          `update app_public.publish_operation
           set updated_at = updated_at - interval '1 day', created_at = created_at - interval '1 day'
           where target_id = $1`,
          [earlier.id],
        )
      })
      await deleteTreeNode(client, folder.id)

      await client.query(`select app_public.restore_deleted_tree_node($1)`, [
        folder.id,
      ])
      expect(await treeRow(client, 'document_tree', together.id)).not.toBeNull()
      expect(await treeRow(client, 'document_tree', earlier.id)).toBeNull()
    }))

  test('document: a folder-name collision at the original level is reported', () =>
    withPublisher(async (client) => {
      const folder = await addTreeFolder(client, null, 'Blog')
      await deleteTreeNode(client, folder.id)
      await addTreeFolder(client, null, 'Blog')

      await expect(
        client.query(`select app_public.restore_deleted_tree_node($1)`, [
          folder.id,
        ]),
      ).rejects.toMatchObject({
        code: '23505',
        constraint: 'document_tree_folder_name_unique_per_parent',
      })
    }))

  test('document: new_name resolves a folder-name collision', () =>
    withPublisher(async (client) => {
      const folder = await addTreeFolder(client, null, 'Blog')
      const child = await addTreeNode(client, folder.id, 'post')
      await deleteTreeNode(client, folder.id)
      await addTreeFolder(client, null, 'Blog')

      const { rows } = await client.query<{ name: string }>(
        `select name from app_public.restore_deleted_tree_node($1, null, null, false, 'Blog (restored)')`,
        [folder.id],
      )
      expect(rows[0]!.name).toBe('Blog (restored)')
      expect(await treeRow(client, 'document_tree', child.id)).not.toBeNull()
    }))

  test('symbol: restores a deleted folder subtree as a unit', () =>
    withPublisher(async (client) => {
      const folder = await addTypedTreeFolder(
        client,
        'add_symbol_node',
        'sym-root',
      )
      const first = await makeSymbol(client, 'sym-1', { parentId: folder })
      const second = await makeSymbol(client, 'sym-2', { parentId: folder })

      await client.query(`select app_public.delete_symbol_node($1)`, [folder])
      await client.query(`select app_public.restore_deleted_symbol_node($1)`, [
        folder,
      ])

      for (const id of [folder, first.nodeId, second.nodeId]) {
        expect(await treeRow(client, 'symbol_tree', id)).not.toBeNull()
        const ops = await nodeOps(client, id)
        expect(ops.find((o) => o.operation === 'add')?.status).toBe('pending')
      }
      expect(await getDeletedAt(client, first.documentId)).toBeNull()
    }))
})

describe('orphaned_documents lists deleted folders', () => {
  test('document folder appears as a folder row with its pages nested under it, and vanishes once restored', () =>
    withPublisher(async (client) => {
      const folder = await addTreeFolder(client, null, 'Section')
      const child = await addTreeNode(client, folder.id, 'child')
      await deleteTreeNode(client, folder.id)

      const rows = await orphanRows(client, [folder.id, child.id])
      const folderRow = rows.find((r) => r.node_id === folder.id)
      const childRow = rows.find((r) => r.node_id === child.id)
      expect(folderRow).toMatchObject({
        node_type: 'folder',
        document_id: null,
        tree: 'document',
        last_known_name: 'Section',
        last_known_slug_path: null,
        source_kind: 'add',
      })
      expect(folderRow!.deleted_at).not.toBeNull()
      expect(childRow).toMatchObject({
        node_type: 'document',
        parent_node_id: folder.id,
      })

      await client.query(`select app_public.restore_deleted_tree_node($1)`, [
        folder.id,
      ])
      expect(await orphanRows(client, [folder.id, child.id])).toHaveLength(0)
    }))

  test('published document folder carries was_published and restores', () =>
    withPublisher(async (client) => {
      const folder = await addTreeFolder(client, null, 'Live Section')
      await addTreeNode(client, folder.id, 'live-child')
      await applyPendingTreeOps(client)

      await deleteTreeNode(client, folder.id)
      await applyPendingTreeOps(client)

      const [row] = await orphanRows(client, [folder.id])
      expect(row).toMatchObject({
        node_type: 'folder',
        was_published: true,
        source_kind: 'delete',
      })

      await client.query(`select app_public.restore_deleted_tree_node($1)`, [
        folder.id,
      ])
      expect(await treeRow(client, 'document_tree', folder.id)).not.toBeNull()
    }))

  test('symbol and template folders are listed with their slug path', () =>
    withPublisher(async (client) => {
      const symbolFolder = await addTypedTreeFolder(
        client,
        'add_symbol_node',
        'sym-f',
      )
      const templateRoot = await addTypedTreeFolder(
        client,
        'add_template_node',
        'tpl-f',
      )
      const templateFolder = await addTypedTreeFolder(
        client,
        'add_template_node',
        'tpl-g',
        templateRoot,
      )
      await client.query(`select app_public.delete_symbol_node($1)`, [
        symbolFolder,
      ])
      await client.query(`select app_public.delete_template_node($1)`, [
        templateFolder,
      ])

      const rows = await orphanRows(client, [symbolFolder, templateFolder])
      expect(rows.find((r) => r.node_id === symbolFolder)).toMatchObject({
        tree: 'symbol',
        node_type: 'folder',
        last_known_slug_path: 'sym-f',
      })
      expect(rows.find((r) => r.node_id === templateFolder)).toMatchObject({
        tree: 'template',
        node_type: 'folder',
        last_known_slug_path: 'tpl-f/tpl-g',
        parent_node_id: templateRoot,
        source_kind: 'delete',
        deleted_by: 'pub-user',
      })
    }))

  test('re-deleting a restored folder lists its latest parent', () =>
    withPublisher(async (client) => {
      const folder = await addTreeFolder(client, null, 'Moving')
      await applyPendingTreeOps(client)
      await deleteTreeNode(client, folder.id)
      await client.query(`select app_public.restore_deleted_tree_node($1)`, [
        folder.id,
      ])
      const target = await addTreeFolder(client, null, 'Target')
      await moveTreeNode(client, folder.id, target.id)
      await deleteTreeNode(client, folder.id)

      const [row] = await orphanRows(client, [folder.id])
      expect(row?.parent_node_id).toBe(target.id)
    }))

  test('the trees filter limits the listing', () =>
    withPublisher(async (client) => {
      const page = await makePage(client, 'filtered-page')
      const symbol = await makeSymbol(client, 'filtered-symbol')
      await deleteTreeNode(client, page.nodeId)
      await client.query(`select app_public.delete_symbol_node($1)`, [
        symbol.nodeId,
      ])
      const ids = [page.nodeId, symbol.nodeId]

      expect(await orphanRows(client, ids)).toHaveLength(2)
      const symbolsOnly = await orphanRows(client, ids, ['symbol'])
      expect(symbolsOnly.map((r) => r.node_id)).toEqual([symbol.nodeId])
    }))
})
