import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import {
  addAssetFolder,
  addAssetNode,
  deleteAssetNode,
  purgeAssetNode,
} from '../helpers/asset-tree.js'
import { asOwner, withOwner, withUser } from '../helpers/pg-session.js'
import { makeTemplate, orphanRows } from '../helpers/restore.js'
import {
  beginAssetReplacement,
  deletionJobs,
  existingAssets,
  seedImageAsset,
} from '../helpers/storage.js'

async function assetDeletedAt(client: PoolClient, assetId: string) {
  const { rows } = await client.query<{ deleted_at: string | null }>(
    `select deleted_at from app_public.asset where id = $1`,
    [assetId],
  )
  return rows[0]?.deleted_at ?? null
}

async function assetTrashSize(client: PoolClient) {
  const { rows } = await client.query<{ count: number }>(
    `select count(*)::int as count from app_public.orphaned_documents(array['asset']::app_public.tree_kind[])`,
  )
  return rows[0]!.count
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
      const assetId = await seedImageAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'pic.png',
        assetId: assetId,
        parentId: folder,
        orderIndex: 'a2',
      })

      await deleteAssetNode(client, nodeId)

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
      const assetId = await seedImageAsset(client)
      const first = await addAssetNode(client, {
        slug: 'one.png',
        assetId: assetId,
        parentId: folder,
      })
      const second = await addAssetNode(client, {
        slug: 'two.png',
        assetId: assetId,
      })

      await deleteAssetNode(client, first)
      expect(await orphanRows(client, [first])).toHaveLength(0)

      await deleteAssetNode(client, second)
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
      const assetId = await seedImageAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'inside.png',
        assetId: assetId,
        parentId: folder,
      })
      await deleteAssetNode(client, folder)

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
      const assetId = await seedImageAsset(client, 'pending')
      const { rows } = await asOwner(client, () =>
        client.query<{ id: string }>(
          `insert into app_public.asset_tree (parent_id, asset_id, path, slug, slug_path, node_type, name)
           values (null, $1, text2ltree(replace($2, '-', '_')), 'pending.png', 'pending.png', 'asset', 'pending.png')
           returning id`,
          [assetId, assetId],
        ),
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
      const assetId = await seedImageAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'pic.png',
        assetId: assetId,
        parentId: folder,
        orderIndex: 'a3',
      })

      await deleteAssetNode(client, nodeId)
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
      const assetId = await seedImageAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'pic.png',
        assetId: assetId,
        parentId: folder,
      })
      await deleteAssetNode(client, nodeId)
      await deleteAssetNode(client, folder)

      await expect(
        client.query(`select app_public.restore_deleted_asset_node($1)`, [
          nodeId,
        ]),
      ).rejects.toMatchObject({ code: '23503' })
    }))

  test('reports a slug collision at the target location', () =>
    withUser(async (client) => {
      const assetId = await seedImageAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'pic.png',
        assetId: assetId,
      })
      await deleteAssetNode(client, nodeId)
      const other = await seedImageAsset(client)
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
      const assetId = await seedImageAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'pic.png',
        assetId: assetId,
        parentId: folder,
      })
      await deleteAssetNode(client, folder)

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
      const kept = await seedImageAsset(client)
      const purged = await seedImageAsset(client)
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

      await deleteAssetNode(client, folder)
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
      const assetId = await seedImageAsset(client)
      const nodeId = await addAssetNode(client, {
        slug: 'guarded.png',
        assetId: assetId,
      })
      await deleteAssetNode(client, nodeId)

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

describe('purge_deleted_asset_node', () => {
  test('deletes the asset with its trash entry and queues the object for removal', () =>
    withUser(async (client, userId) => {
      const assetId = await seedImageAsset(client)
      const nodeId = await addAssetNode(client, { slug: 'gone.png', assetId })
      await deleteAssetNode(client, nodeId)

      expect(await purgeAssetNode(client, nodeId)).toBe(1)

      expect(await orphanRows(client, [nodeId])).toHaveLength(0)
      expect(await existingAssets(client, [assetId])).toEqual([])
      expect(await deletionJobs(client)).toBe(1)
      await withOwner(client, async () => {
        const { rows } = await client.query(
          `select l.user_id, d.slug, d.asset_id, d.node_type, d.name
           from app_public.audit_log l
           join app_public.audit_asset_detail d on d.audit_id = l.id
           where l.action = 'ASSET_PURGED' and l.entity_id = $1`,
          [nodeId],
        )
        expect(rows).toEqual([
          {
            user_id: userId,
            slug: 'gone.png',
            asset_id: assetId,
            node_type: 'asset',
            name: 'gone.png',
          },
        ])
      })
    }))

  test('deletes a trashed folder with everything trashed below it', () =>
    withUser(async (client) => {
      const folder = await addAssetFolder(client, 'album')
      const sub = await addAssetFolder(client, 'sub', { parentId: folder })
      const early = await seedImageAsset(client)
      const late = await seedImageAsset(client)
      const earlyNode = await addAssetNode(client, {
        slug: 'early.png',
        assetId: early,
        parentId: folder,
      })
      const lateNode = await addAssetNode(client, {
        slug: 'late.png',
        assetId: late,
        parentId: sub,
      })
      await deleteAssetNode(client, earlyNode)
      await deleteAssetNode(client, folder)

      expect(await purgeAssetNode(client, folder)).toBe(2)

      expect(
        await orphanRows(client, [folder, sub, earlyNode, lateNode]),
      ).toHaveLength(0)
      expect(await existingAssets(client, [early, late])).toEqual([])
    }))

  test('keeps an asset the trash lists under another node', () =>
    withUser(async (client) => {
      const folder = await addAssetFolder(client, 'first-home')
      const assetId = await seedImageAsset(client)
      const inFolder = await addAssetNode(client, {
        slug: 'one.png',
        assetId,
        parentId: folder,
      })
      const atRoot = await addAssetNode(client, { slug: 'two.png', assetId })
      await deleteAssetNode(client, folder)
      await deleteAssetNode(client, atRoot)

      expect(await purgeAssetNode(client, folder)).toBe(0)

      const listed = await orphanRows(client, [folder, inFolder, atRoot])
      expect(listed.map((row) => row.node_id)).toEqual([atRoot])
      await client.query(`select app_public.restore_deleted_asset_node($1)`, [
        atRoot,
      ])
      expect(await assetDeletedAt(client, assetId)).toBeNull()
    }))

  test('a purged folder cannot be restored', () =>
    withUser(async (client) => {
      const folder = await addAssetFolder(client, 'gone-for-good')
      await deleteAssetNode(client, folder)
      await purgeAssetNode(client, folder)

      await expect(
        client.query(`select app_public.restore_deleted_asset_node($1)`, [
          folder,
        ]),
      ).rejects.toMatchObject({ code: 'P0002' })
    }))

  test('rejects a node that is not in the trash', () =>
    withUser(async (client) => {
      const folder = await addAssetFolder(client, 'still-here')

      await expect(purgeAssetNode(client, folder)).rejects.toMatchObject({
        code: 'P0002',
      })
    }))

  test('requires asset_write', () =>
    withUser(async (client) => {
      const folder = await addAssetFolder(client, 'guarded')
      await deleteAssetNode(client, folder)

      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read content_write asset_read', true)`,
      )
      await expect(purgeAssetNode(client, folder)).rejects.toMatchObject({
        code: '42501',
      })
    }))
})

describe('empty_asset_trash', () => {
  test('deletes every trashed asset and folder and leaves other trees alone', () =>
    withUser(async (client) => {
      const folder = await addAssetFolder(client, 'emptied')
      const assetId = await seedImageAsset(client)
      const nodeId = await addAssetNode(client, { slug: 'pic.png', assetId })
      const template = await makeTemplate(client, 'kept-template')
      await deleteAssetNode(client, folder)
      await deleteAssetNode(client, nodeId)
      await client.query(`select app_public.delete_template_node($1)`, [
        template.nodeId,
      ])

      await client.query(`select app_public.empty_asset_trash()`)

      expect(await assetTrashSize(client)).toBe(0)
      expect(await existingAssets(client, [assetId])).toEqual([])
      expect(await orphanRows(client, [template.nodeId])).toHaveLength(1)
    }))

  test('passes over the deleted node of an asset that is still linked', () =>
    withUser(async (client) => {
      const assetId = await seedImageAsset(client)
      const removed = await addAssetNode(client, { slug: 'copy.png', assetId })
      await addAssetNode(client, { slug: 'kept.png', assetId })
      await deleteAssetNode(client, removed)

      await client.query(`select app_public.empty_asset_trash()`)

      expect(await existingAssets(client, [assetId])).toEqual([assetId])
      await withOwner(client, async () => {
        const { rowCount } = await client.query(
          `select 1 from app_private.purged_tree_node where node_id = $1`,
          [removed],
        )
        expect(rowCount).toBe(0)
      })
    }))
})

describe('an asset whose replacement is still uploading', () => {
  async function trashWithReplacement(client: PoolClient) {
    const folder = await addAssetFolder(client, 'busy')
    const held = await seedImageAsset(client)
    const free = await seedImageAsset(client)
    const heldNode = await addAssetNode(client, {
      slug: 'held.png',
      assetId: held,
      parentId: folder,
    })
    const freeNode = await addAssetNode(client, {
      slug: 'free.png',
      assetId: free,
      parentId: folder,
      orderIndex: 'a1',
    })
    await beginAssetReplacement(client, held)
    await deleteAssetNode(client, folder)
    return { folder, held, free, heldNode, freeNode }
  }

  test('fails the permanent delete of its folder', () =>
    withUser(async (client) => {
      const { folder } = await trashWithReplacement(client)

      await expect(purgeAssetNode(client, folder)).rejects.toMatchObject({
        code: 'BL028',
      })
    }))

  test('stays in the emptied trash with its folder', () =>
    withUser(async (client) => {
      const { folder, held, free, heldNode, freeNode } =
        await trashWithReplacement(client)

      await client.query(`select app_public.empty_asset_trash()`)

      expect(await existingAssets(client, [held, free])).toEqual([held])
      expect(await orphanRows(client, [folder])).toHaveLength(1)
      await withOwner(client, async () => {
        const { rows } = await client.query<{ node_id: string }>(
          `select node_id from app_private.purged_tree_node where node_id = any($1::uuid[])`,
          [[folder, heldNode, freeNode]],
        )
        expect(rows.map((row) => row.node_id)).toEqual([freeNode])
      })
    }))
})

describe('purge_assets', () => {
  test('keeps soft-deleted assets whose upload has not settled', () =>
    withUser(async (client) => {
      const settled = await seedImageAsset(client, 'failed')
      const running = await seedImageAsset(client, 'processing')
      const live = await seedImageAsset(client)
      await withOwner(client, async () => {
        await client.query(
          `update app_public.asset set deleted_at = now() where id = any($1::uuid[])`,
          [[settled, running]],
        )
        await client.query(`select app_private.purge_assets($1::uuid[])`, [
          [settled, running, live],
        ])
      })

      expect(await existingAssets(client, [settled, running, live])).toEqual(
        expect.arrayContaining([running, live]),
      )
      expect(await existingAssets(client, [settled])).toEqual([])
    }))

  test('queues object removal in jobs of 1000 keys', () =>
    withUser(async (client) => {
      await withOwner(client, () =>
        client.query(
          `select app_private.enqueue_object_deletion(
             array(select 'test/chunk-' || n from generate_series(1, 2001) n)
           )`,
        ),
      )

      expect(await deletionJobs(client)).toBe(3)
    }))
})
