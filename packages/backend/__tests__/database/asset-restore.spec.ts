import type { PoolClient } from 'pg'

import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import { addAssetFolder, addAssetNode } from '../helpers/asset-tree.js'
import { withOwner, withUser } from '../helpers/pg-session.js'
import { orphanRows } from '../helpers/restore.js'
import { seedAssetRow } from '../helpers/storage.js'

async function seedAsset(client: PoolClient, state = 'ready') {
  const id = randomUUID()
  await withOwner(client, () =>
    seedAssetRow(client, {
      id,
      state,
      storageKey: `test/${id}`,
      contentType: 'image/png',
      sizeBytes: 100,
    }),
  )
  return id
}

async function deleteNode(client: PoolClient, nodeId: string) {
  await client.query(`select app_public.delete_asset_node($1)`, [nodeId])
}

async function assetDeletedAt(client: PoolClient, assetId: string) {
  const { rows } = await client.query<{ deleted_at: string | null }>(
    `select deleted_at from app_public.asset where id = $1`,
    [assetId],
  )
  return rows[0]?.deleted_at ?? null
}

async function nodeRow(client: PoolClient, nodeId: string) {
  const { rows } = await client.query<{
    id: string
    parent_id: string | null
    slug: string
    slug_path: string
    order_index: string
  }>(
    `select id, parent_id, slug, slug_path, order_index from app_public.asset_tree where id = $1`,
    [nodeId],
  )
  return rows[0] ?? null
}

describe('asset audit trail', () => {
  test('deleting a node writes an ASSET_DELETED entry with the node shape', () =>
    withUser(async (client, userId) => {
      const folder = await addAssetFolder(client, 'pics')
      const assetId = await seedAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'pic.png',
        assetId: assetId,
        parentId: folder,
        orderIndex: 'a2',
      })

      await deleteNode(client, nodeId)

      await withOwner(client, async () => {
        const { rows } = await client.query(
          `select l.action, l.user_id, d.slug, d.slug_path, d.parent_id, d.asset_id, d.node_type, d.order_index
           from app_public.audit_log l
           join app_public.audit_asset_detail d on d.audit_id = l.id
           where l.entity_type = 'asset' and l.entity_id = $1
           order by l.created_at`,
          [nodeId],
        )
        expect(rows.map((r) => r.action)).toEqual([
          'ASSET_CREATED',
          'ASSET_DELETED',
        ])
        expect(rows[1]).toMatchObject({
          user_id: userId,
          slug: 'pic.png',
          slug_path: 'pics/pic.png',
          parent_id: folder,
          asset_id: assetId,
          node_type: 'asset',
          order_index: 'a2',
        })
      })
    }))
})

describe('orphaned_documents lists deleted assets', () => {
  test('lists an asset once its last node is gone, not while another link remains', () =>
    withUser(async (client, userId) => {
      const folder = await addAssetFolder(client, 'shared')
      const assetId = await seedAsset(client)
      const first = await addAssetNode(client, {
        slug: 'one.png',
        assetId: assetId,
        parentId: folder,
      })
      const second = await addAssetNode(client, {
        slug: 'two.png',
        assetId: assetId,
      })

      await deleteNode(client, first)
      expect(await orphanRows(client, [first])).toHaveLength(0)

      await deleteNode(client, second)
      const [row] = await orphanRows(client, [first, second])
      expect(row).toMatchObject({
        node_id: second,
        tree: 'asset',
        node_type: 'asset',
        last_known_name: 'two.png',
        last_known_slug_path: 'two.png',
        parent_node_id: null,
        deleted_by: userId,
        document_id: null,
      })
    }))

  test('lists deleted asset folders and honours the trees filter', () =>
    withUser(async (client) => {
      const folder = await addAssetFolder(client, 'gone-folder')
      const assetId = await seedAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'inside.png',
        assetId: assetId,
        parentId: folder,
      })
      await deleteNode(client, folder)

      const rows = await orphanRows(client, [folder, nodeId], ['asset'])
      expect(rows.find((r) => r.node_id === folder)).toMatchObject({
        tree: 'asset',
        node_type: 'folder',
        last_known_slug_path: 'gone-folder',
      })
      expect(rows.find((r) => r.node_id === nodeId)?.parent_node_id).toBe(
        folder,
      )
      expect(
        await orphanRows(client, [folder, nodeId], ['document']),
      ).toHaveLength(0)
    }))

  test('an expired upload is neither listed nor restorable', () =>
    withUser(async (client) => {
      const assetId = await seedAsset(client, 'pending')
      const { rows } = await client.query<{ id: string }>(
        `insert into app_public.asset_tree (parent_id, asset_id, path, slug, slug_path, node_type, name)
         values (null, $1, text2ltree(replace($2, '-', '_')), 'pending.png', 'pending.png', 'asset', 'pending.png')
         returning id`,
        [assetId, assetId],
      )
      const nodeId = rows[0]!.id
      await withOwner(client, async () => {
        await client.query(
          `select app_private.expire_asset_upload_internal($1)`,
          [assetId],
        )
      })

      expect(await orphanRows(client, [nodeId])).toHaveLength(0)
      await expect(
        client.query(`select app_public.restore_deleted_asset_node($1)`, [
          nodeId,
        ]),
      ).rejects.toMatchObject({ code: 'P0002' })
    }))
})

describe('restore_deleted_asset_node', () => {
  test('re-creates the node with its original id and clears the soft-delete marker', () =>
    withUser(async (client) => {
      const folder = await addAssetFolder(client, 'restore-me')
      const assetId = await seedAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'pic.png',
        assetId: assetId,
        parentId: folder,
        orderIndex: 'a3',
      })

      await deleteNode(client, nodeId)
      expect(await assetDeletedAt(client, assetId)).not.toBeNull()

      await client.query(`select app_public.restore_deleted_asset_node($1)`, [
        nodeId,
      ])
      expect(await nodeRow(client, nodeId)).toMatchObject({
        parent_id: folder,
        slug: 'pic.png',
        slug_path: 'restore-me/pic.png',
        order_index: 'a3',
      })
      expect(await assetDeletedAt(client, assetId)).toBeNull()
      expect(await orphanRows(client, [nodeId])).toHaveLength(0)
    }))

  test('errors when the original parent folder is gone', () =>
    withUser(async (client) => {
      const folder = await addAssetFolder(client, 'old-home')
      const assetId = await seedAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'pic.png',
        assetId: assetId,
        parentId: folder,
      })
      await deleteNode(client, nodeId)
      await deleteNode(client, folder)

      await expect(
        client.query(`select app_public.restore_deleted_asset_node($1)`, [
          nodeId,
        ]),
      ).rejects.toMatchObject({ code: '23503' })
    }))

  test('reports a slug collision at the target location', () =>
    withUser(async (client) => {
      const assetId = await seedAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'pic.png',
        assetId: assetId,
      })
      await deleteNode(client, nodeId)
      const other = await seedAsset(client)
      await addAssetNode(client, { slug: 'pic.png', assetId: other })

      await expect(
        client.query(`select app_public.restore_deleted_asset_node($1)`, [
          nodeId,
        ]),
      ).rejects.toMatchObject({ code: '23505' })
    }))

  test('re-homes at the top level with a new slug', () =>
    withUser(async (client) => {
      const folder = await addAssetFolder(client, 'old-home')
      const assetId = await seedAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'pic.png',
        assetId: assetId,
        parentId: folder,
      })
      await deleteNode(client, folder)

      const { rows } = await client.query<{
        parent_id: string | null
        slug_path: string
      }>(
        `select parent_id, slug_path from app_public.restore_deleted_asset_node($1, null, 'pic-2.png', true)`,
        [nodeId],
      )
      expect(rows[0]).toEqual({ parent_id: null, slug_path: 'pic-2.png' })
      expect(await assetDeletedAt(client, assetId)).toBeNull()
    }))

  test('restores a folder subtree as a unit and skips assets already purged', () =>
    withUser(async (client) => {
      const folder = await addAssetFolder(client, 'album')
      const kept = await seedAsset(client)
      const purged = await seedAsset(client)
      const keptNode = await addAssetNode(client, {
        slug: 'kept.png',
        assetId: kept,
        parentId: folder,
      })
      const purgedNode = await addAssetNode(client, {
        slug: 'purged.png',
        assetId: purged,
        parentId: folder,
      })

      await deleteNode(client, folder)
      await withOwner(client, async () => {
        await client.query(`delete from app_public.asset where id = $1`, [
          purged,
        ])
      })

      await client.query(`select app_public.restore_deleted_asset_node($1)`, [
        folder,
      ])
      expect(await nodeRow(client, folder)).not.toBeNull()
      expect(await nodeRow(client, keptNode)).not.toBeNull()
      expect(await nodeRow(client, purgedNode)).toBeNull()
      expect(await assetDeletedAt(client, kept)).toBeNull()
    }))

  test('requires asset_write', () =>
    withUser(async (client) => {
      const assetId = await seedAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'guarded.png',
        assetId: assetId,
      })
      await deleteNode(client, nodeId)

      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read content_write asset_read', true)`,
      )
      await expect(
        client.query(`select app_public.restore_deleted_asset_node($1)`, [
          nodeId,
        ]),
      ).rejects.toMatchObject({ code: '42501' })
    }))
})
