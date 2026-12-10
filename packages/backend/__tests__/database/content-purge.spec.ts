import type { PoolClient } from 'pg'

import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import { openOwnerClient, withOwner, withUser } from '../helpers/pg-session.js'
import {
  applySubmitted,
  submitAndApplyDraft,
  submitDraft,
  withPublisher,
} from '../helpers/publish.js'
import { committed, race } from '../helpers/races.js'
import {
  type ContentTree,
  applyPendingTreeOps,
  deleteContentNode,
  deleteTreeNode,
  emptyContentTrash,
  existingDocuments,
  makePage,
  makeSymbol,
  makeTemplate,
  orphanRows,
  publishedRow,
  purgeContentNode,
  restoreContentNode,
  treeRow,
} from '../helpers/restore.js'
import {
  addSyncedSymbol,
  addTreeFolder,
  addTreeNode,
  addTypedTreeFolder,
  insertBareDocument,
  primeDefaultVariantCache,
  readAuditEntries,
} from '../helpers/tree.js'

interface TreeFixture {
  action: string
  leaf: typeof makeSymbol
  folder: (client: PoolClient, name: string) => Promise<string>
}

const TREES: Record<ContentTree, TreeFixture> = {
  document: {
    action: 'PAGE_PURGED',
    leaf: (client, slug, options) =>
      makePage(client, slug, options?.name, options?.parentId),
    folder: async (client, name) =>
      (await addTreeFolder(client, null, name)).id,
  },
  symbol: {
    action: 'SYMBOL_PURGED',
    leaf: makeSymbol,
    folder: (client, name) =>
      addTypedTreeFolder(client, 'add_symbol_node', name),
  },
  template: {
    action: 'TEMPLATE_PURGED',
    leaf: makeTemplate,
    folder: (client, name) =>
      addTypedTreeFolder(client, 'add_template_node', name),
  },
}

const TREE_KINDS = Object.keys(TREES) as ContentTree[]

const PURGE_AUDIT = `
  select l.action, l.user_id,
         coalesce(n.name, t.name) as name,
         coalesce(n.document_id, t.document_id) as document_id
  from app_public.audit_log l
  left join app_public.audit_content_node_detail n on n.audit_id = l.id
  left join app_public.audit_template_detail t on t.audit_id = l.id
  where l.entity_id = $1 and l.action::text like '%\\_PURGED'`

async function trashOneInEachTree(client: PoolClient) {
  const page = await makePage(client, 'in-pages')
  const symbol = await makeSymbol(client, 'in-symbols')
  const template = await makeTemplate(client, 'in-templates')
  await deleteContentNode(client, 'document', page.nodeId)
  await deleteContentNode(client, 'symbol', symbol.nodeId)
  await deleteContentNode(client, 'template', template.nodeId)
  return [page.nodeId, symbol.nodeId, template.nodeId]
}

describe.each(TREE_KINDS)('purging the %s trash', (tree) => {
  const { action, leaf, folder } = TREES[tree]

  test('deletes the document with its trash entry and audits it', () =>
    withUser(async (client, userId) => {
      const { documentId, nodeId } = await leaf(client, 'gone', {
        name: 'Gone',
      })
      await deleteContentNode(client, tree, nodeId)

      expect(await purgeContentNode(client, tree, nodeId)).toBe(1)

      expect(await orphanRows(client, [nodeId])).toHaveLength(0)
      expect(await existingDocuments(client, [documentId])).toEqual([])
      expect(await readAuditEntries(client, PURGE_AUDIT, [nodeId])).toEqual([
        { action, user_id: userId, name: 'Gone', document_id: documentId },
      ])
    }))

  test('deletes a trashed folder with what was trashed below it earlier', () =>
    withUser(async (client) => {
      const parent = await folder(client, 'section')
      const early = await leaf(client, 'early', { parentId: parent })
      const late = await leaf(client, 'late', { parentId: parent })
      await deleteContentNode(client, tree, early.nodeId)
      await deleteContentNode(client, tree, parent)

      expect(await purgeContentNode(client, tree, parent)).toBe(2)

      expect(
        await orphanRows(client, [parent, early.nodeId, late.nodeId]),
      ).toHaveLength(0)
      expect(
        await existingDocuments(client, [early.documentId, late.documentId]),
      ).toEqual([])
    }))

  test('empties its own trash and leaves the other trees alone', () =>
    withUser(async (client) => {
      const trashed = await trashOneInEachTree(client)

      await emptyContentTrash(client, tree)

      const left = await orphanRows(client, trashed)
      expect(left.map((row) => row.tree).toSorted()).toEqual(
        TREE_KINDS.filter((kind) => kind !== tree).toSorted(),
      )
    }))

  test('a purged folder cannot be restored', () =>
    withUser(async (client) => {
      const parent = await folder(client, 'gone-for-good')
      await deleteContentNode(client, tree, parent)
      await purgeContentNode(client, tree, parent)

      await expect(
        restoreContentNode(client, tree, parent),
      ).rejects.toMatchObject({ code: 'P0002' })
    }))

  test('rejects a node that is not in the trash', () =>
    withUser(async (client) => {
      const parent = await folder(client, 'still-here')

      await expect(
        purgeContentNode(client, tree, parent),
      ).rejects.toMatchObject({ code: 'P0002' })
    }))

  test('requires content_write', () =>
    withUser(async (client) => {
      const parent = await folder(client, 'guarded')
      await deleteContentNode(client, tree, parent)

      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read asset_read asset_write', true)`,
      )
      await expect(
        purgeContentNode(client, tree, parent),
      ).rejects.toMatchObject({ code: '42501' })
    }))
})

describe('a page whose deletion is not published', () => {
  async function trashLiveSection(client: PoolClient) {
    const section = await addTreeFolder(client, null, 'Live section')
    const live = await addTreeNode(client, section.id, 'live-page')
    await applyPendingTreeOps(client)
    const draft = await makePage(client, 'never-published')
    await deleteTreeNode(client, section.id)
    await deleteTreeNode(client, draft.nodeId)
    return { section, live, draft }
  }

  test('fails the permanent delete of the folder above it', () =>
    withPublisher(async (client) => {
      const { section } = await trashLiveSection(client)

      await expect(
        purgeContentNode(client, 'document', section.id),
      ).rejects.toMatchObject({ code: 'BL029' })
    }))

  test('stays in the emptied trash until the deletion is published', () =>
    withPublisher(async (client) => {
      const { section, live, draft } = await trashLiveSection(client)

      expect(await emptyContentTrash(client, 'document')).toBe(1)

      const held = await orphanRows(client, [section.id, live.id, draft.nodeId])
      expect(held.map((row) => [row.node_id, row.is_live]).toSorted()).toEqual(
        [
          [section.id, true],
          [live.id, true],
        ].toSorted(),
      )

      await applyPendingTreeOps(client)
      expect(await purgeContentNode(client, 'document', section.id)).toBe(1)
      expect(await existingDocuments(client, [live.document_id!])).toEqual([])
    }))

  test('loses its content in the delete snapshot once deleted permanently', () =>
    withPublisher(async (client) => {
      const { section } = await trashLiveSection(client)
      await applyPendingTreeOps(client)

      await purgeContentNode(client, 'document', section.id)

      const { rows } = await client.query(
        `select deleted_subtree_snapshot as snapshot, snapshot_document_ids as ids
         from app_public.publish_operation
         where target_id = $1 and operation = 'delete'`,
        [section.id],
      )
      expect(rows[0]).toMatchObject({
        ids: [],
        snapshot: [
          { tree_row: { name: 'Live section' }, document: null },
          { tree_row: { slug: 'live-page' }, document: null },
        ],
      })
    }))
})

describe('a symbol whose deletion is not published', () => {
  async function trashLiveSymbol(client: PoolClient) {
    const symbol = await addSyncedSymbol(client, 'Live symbol', 'live-symbol')
    await submitAndApplyDraft(client)
    await deleteContentNode(client, 'symbol', symbol.id)
    return symbol.id
  }

  test('fails the permanent delete', () =>
    withPublisher(async (client) => {
      const nodeId = await trashLiveSymbol(client)

      await expect(
        purgeContentNode(client, 'symbol', nodeId),
      ).rejects.toMatchObject({ code: 'BL029' })
    }))

  test('stays in the emptied trash until the deletion is published', () =>
    withPublisher(async (client) => {
      const nodeId = await trashLiveSymbol(client)

      expect(await emptyContentTrash(client, 'symbol')).toBe(0)
      expect(await orphanRows(client, [nodeId])).toMatchObject([
        { is_live: true },
      ])

      await submitAndApplyDraft(client)
      expect(await purgeContentNode(client, 'symbol', nodeId)).toBe(1)
    }))
})

describe('held trash entries', () => {
  test('a document still published under another node is held', () =>
    withPublisher(async (client) => {
      const page = await makePage(client, 'published-page')
      await applyPendingTreeOps(client)
      await deleteTreeNode(client, page.nodeId)
      const { rows } = await client.query<{ id: string }>(
        `select id from app_public.add_template_node(null, 'relinked', 'template', $1)`,
        [page.documentId],
      )
      const templateNode = rows[0]!.id
      await deleteContentNode(client, 'template', templateNode)

      await expect(
        purgeContentNode(client, 'template', templateNode),
      ).rejects.toMatchObject({ code: 'BL029' })
    }))

  test('an entry with an operation in a submitted publish is held', () =>
    withPublisher(async (client) => {
      const { nodeId } = await makePage(client, 'queued-page')
      await submitDraft(client)
      await deleteTreeNode(client, nodeId)

      await expect(
        purgeContentNode(client, 'document', nodeId),
      ).rejects.toMatchObject({ code: 'BL029' })
    }))
})

describe('a draft holding operations of a purged page', () => {
  test('publishes without failing an operation', () =>
    withPublisher(async (client) => {
      const page = await makePage(client, 'drafted-then-purged')
      await primeDefaultVariantCache(client, page.documentId, { hash: 'dp-1' })
      const kept = await makePage(client, 'drafted-and-kept')
      await deleteTreeNode(client, page.nodeId)
      await purgeContentNode(client, 'document', page.nodeId)

      const publishId = await submitDraft(client)
      await applySubmitted(client, publishId)

      const { rows } = await client.query<{ status: string }>(
        `select distinct status from app_public.publish_operation
         where publish_id = $1 and status = 'failed'`,
        [publishId],
      )
      expect(rows).toEqual([])
      expect(await publishedRow(client, kept.nodeId)).not.toBeNull()
    }))
})

describe('documents without a node', () => {
  test('are listed in the page trash only and deleted when it is emptied', () =>
    withUser(async (client) => {
      const orphan = await insertBareDocument(client)
      await withOwner(client, () =>
        client.query(
          `update app_public.document set deleted_at = now() where id = $1`,
          [orphan],
        ),
      )
      const symbol = await makeSymbol(client, 'kept-symbol')
      await deleteContentNode(client, 'symbol', symbol.nodeId)
      const ids = [orphan, symbol.documentId]

      const { rows } = await client.query<{ document_id: string }>(
        `select document_id from app_public.orphaned_documents(array['document']::app_public.tree_kind[])
         where document_id = any($1::uuid[])`,
        [ids],
      )
      expect(rows.map((row) => row.document_id)).toEqual([orphan])

      await emptyContentTrash(client, 'document')

      expect(await existingDocuments(client, ids)).toEqual([symbol.documentId])
    }))
})

describe('restore after a permanent delete', () => {
  test('a folder comes back without the page whose document is gone', () =>
    withUser(async (client) => {
      const section = await addTreeFolder(client, null, 'Old home')
      const first = await addTreeNode(client, section.id, 'first-home')
      await deleteTreeNode(client, section.id)
      const second = await addTreeNode(
        client,
        null,
        'second-home',
        undefined,
        first.document_id!,
      )
      await deleteTreeNode(client, second.id)
      await purgeContentNode(client, 'document', second.id)

      await restoreContentNode(client, 'document', section.id)

      expect(await treeRow(client, 'document_tree', section.id)).not.toBeNull()
      expect(await treeRow(client, 'document_tree', first.id)).toBeNull()
    }))

  test('a restore that runs first keeps its node', async () => {
    const folderId = await committed(async (client) => {
      const id = await addTypedTreeFolder(
        client,
        'add_template_node',
        `race-${randomUUID()}`,
      )
      await deleteContentNode(client, 'template', id)
      return id
    })
    try {
      const error = await race(
        (client) => restoreContentNode(client, 'template', folderId),
        (client) => purgeContentNode(client, 'template', folderId),
      )
      expect(error).toMatchObject({ code: 'P0002' })
    } finally {
      await using owner = await openOwnerClient()
      await owner.client.query(
        'delete from app_public.template_tree where id = $1',
        [folderId],
      )
    }
  })
})
