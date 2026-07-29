import type { PoolClient } from 'pg'

import { assetCategoryForMime } from '@rblocks/core/cms/assets'
import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import {
  becomeOwner,
  becomeUser,
  withAnonymous,
  withRootDb,
} from '../helpers/utils.js'

interface GalleryAssetSeed {
  contentType?: string
  sizeBytes?: number
  createdAt?: string
}

async function seedGalleryAsset(
  client: PoolClient,
  seed: GalleryAssetSeed = {},
): Promise<string> {
  const id = randomUUID()
  const contentType = seed.contentType ?? 'image/png'
  await client.query(
    `insert into app_public.asset
       (id, state, storage_key, content_type, category, original_filename, size_bytes, created_at)
     values ($1, 'ready', $2, $3, $4, $5, $6, coalesce($7::timestamptz, now()))`,
    [
      id,
      `test/${id}`,
      contentType,
      assetCategoryForMime(contentType) ?? 'other',
      `file-${id}`,
      seed.sizeBytes ?? 100,
      seed.createdAt ?? null,
    ],
  )
  return id
}

async function addFolder(
  client: PoolClient,
  slug: string,
  options: { parentId?: string | null; orderIndex?: string } = {},
): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.add_asset_node($1, $2, 'folder', null, $3)`,
    [options.parentId ?? null, slug, options.orderIndex ?? 'a0'],
  )
  return rows[0]!.id
}

async function addAssetNode(
  client: PoolClient,
  options: {
    parentId?: string | null
    slug: string
    assetId: string
    name?: string
    orderIndex?: string
  },
): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.add_asset_node($1, $2, 'asset', $3, $4, $5)`,
    [
      options.parentId ?? null,
      options.slug,
      options.assetId,
      options.orderIndex ?? 'a0',
      options.name ?? '',
    ],
  )
  return rows[0]!.id
}

async function galleryIds(
  client: PoolClient,
  options: {
    parentId?: string | null
    search?: string | null
    sort?: 'natural' | 'name' | 'size' | 'content_type' | 'created_at'
    desc?: boolean
  } = {},
): Promise<string[]> {
  // Mirrors the client: a term that is blank once trimmed is a folder listing,
  // not a search of the whole tree.
  const term = options.search?.trim()
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.${term ? 'asset_search_nodes' : 'asset_folder_nodes'}(
       $1, $2::app_public.asset_gallery_sort, $3)`,
    [
      term ? term : (options.parentId ?? null),
      options.sort ?? 'created_at',
      options.desc ?? true,
    ],
  )
  return rows.map((row) => row.id)
}

async function subtreeAssetIds(
  client: PoolClient,
  rootId: string | null = null,
  category: string[] | null = null,
): Promise<string[]> {
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.asset_subtree_nodes($1, $2::app_public.asset_category[])`,
    [rootId, category],
  )
  return rows.map((row) => row.id)
}

async function subtreeIds(
  client: PoolClient,
  rootId: string | null = null,
  maxDepth: number | null = null,
): Promise<string[]> {
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.asset_folder_subtree($1, $2)`,
    [rootId, maxDepth],
  )
  return rows.map((row) => row.id)
}

describe('asset_folder_nodes / asset_search_nodes', () => {
  test('folder mode lists only direct, live asset children', () =>
    withRootDb(async (client) => {
      const rootAsset = await seedGalleryAsset(client)
      const childAsset = await seedGalleryAsset(client)
      const deepAsset = await seedGalleryAsset(client)
      const deletedAsset = await seedGalleryAsset(client)
      await becomeUser(client)

      const folderId = await addFolder(client, 'gallery-folder')
      const subId = await addFolder(client, 'gallery-sub', {
        parentId: folderId,
      })
      const rootNode = await addAssetNode(client, {
        slug: 'root.png',
        assetId: rootAsset,
      })
      const childNode = await addAssetNode(client, {
        parentId: folderId,
        slug: 'child.png',
        assetId: childAsset,
      })
      const deepNode = await addAssetNode(client, {
        parentId: subId,
        slug: 'deep.png',
        assetId: deepAsset,
      })
      await addAssetNode(client, {
        slug: 'deleted.png',
        assetId: deletedAsset,
        orderIndex: 'a1',
      })

      await becomeOwner(client)
      await client.query(
        `update app_public.asset set deleted_at = now() where id = $1`,
        [deletedAsset],
      )
      await becomeUser(client)

      expect(await galleryIds(client)).toEqual([rootNode])
      expect(await galleryIds(client, { parentId: folderId })).toEqual([
        childNode,
      ])
      expect(await galleryIds(client, { parentId: subId })).toEqual([deepNode])
    }))

  test('pending and expired uploads are hidden until finalized', () =>
    withRootDb(async (client) => {
      const readyAsset = await seedGalleryAsset(client)
      const pendingAsset = await seedGalleryAsset(client)
      const uploadedAsset = await seedGalleryAsset(client)
      const expiredAsset = await seedGalleryAsset(client)
      await becomeUser(client)

      const readyNode = await addAssetNode(client, {
        slug: 'finished.png',
        assetId: readyAsset,
      })
      await addAssetNode(client, {
        slug: 'in-flight.png',
        assetId: pendingAsset,
        orderIndex: 'a1',
      })
      const uploadedNode = await addAssetNode(client, {
        slug: 'finalized.png',
        assetId: uploadedAsset,
        orderIndex: 'a2',
      })
      await addAssetNode(client, {
        slug: 'stale.png',
        assetId: expiredAsset,
        orderIndex: 'a3',
      })

      await becomeOwner(client)
      await client.query(
        `update app_public.asset set state = 'pending' where id = $1`,
        [pendingAsset],
      )
      await client.query(
        `update app_public.asset set state = 'uploaded' where id = $1`,
        [uploadedAsset],
      )
      await client.query(
        `update app_public.asset set state = 'expired' where id = $1`,
        [expiredAsset],
      )
      await becomeUser(client)

      expect(
        await galleryIds(client, { sort: 'natural', desc: false }),
      ).toEqual([readyNode, uploadedNode])
      expect(await galleryIds(client, { search: 'finished' })).toEqual([
        readyNode,
      ])
    }))

  test('sorts by every field in both directions with a stable id tiebreak', () =>
    withRootDb(async (client) => {
      const pdfAsset = await seedGalleryAsset(client, {
        contentType: 'application/pdf',
        sizeBytes: 300,
        createdAt: '2024-01-01T00:00:00Z',
      })
      const pngAsset = await seedGalleryAsset(client, {
        contentType: 'image/png',
        sizeBytes: 100,
        createdAt: '2024-03-01T00:00:00Z',
      })
      const mp4Asset = await seedGalleryAsset(client, {
        contentType: 'video/mp4',
        sizeBytes: 200,
        createdAt: '2024-02-01T00:00:00Z',
      })
      await becomeUser(client)

      const folderId = await addFolder(client, 'gallery-sorting')
      const named = await addAssetNode(client, {
        parentId: folderId,
        slug: 'zulu.pdf',
        assetId: pdfAsset,
        name: 'alpha',
        orderIndex: 'a0',
      })
      const unnamed = await addAssetNode(client, {
        parentId: folderId,
        slug: 'mike.png',
        assetId: pngAsset,
        name: '',
        orderIndex: 'a1',
      })
      const last = await addAssetNode(client, {
        parentId: folderId,
        slug: 'alpha.mp4',
        assetId: mp4Asset,
        name: 'zulu',
        orderIndex: 'a2',
      })
      const { rows: unsizedAssets } = await client.query<{ id: string }>(
        `select id from app_private.begin_asset_upload($1, 'nova.png', 'nova', 'nova.png', 'image/png', 'image', 'png', 50, 'a3', 3600, 20)`,
        [folderId],
      )
      const { rows: unsizedNodes } = await client.query<{ id: string }>(
        `select id from app_public.asset_tree where asset_id = $1`,
        [unsizedAssets[0]!.id],
      )
      const unsized = unsizedNodes[0]!.id
      await becomeOwner(client)
      await client.query(
        `update app_public.asset set state = 'failed' where id = $1`,
        [unsizedAssets[0]!.id],
      )
      await becomeUser(client)

      const list = (
        sort: 'natural' | 'name' | 'size' | 'content_type' | 'created_at',
        desc: boolean,
      ) => galleryIds(client, { parentId: folderId, sort, desc })
      const pngTie = [unnamed, unsized].toSorted()

      const byTreeOrder = [named, unnamed, last, unsized]
      expect(await list('natural', false)).toEqual(byTreeOrder)
      expect(await list('natural', true)).toEqual([...byTreeOrder].reverse())

      const { rows: bareRows } = await client.query<{ id: string }>(
        `select id from app_public.asset_folder_nodes($1)`,
        [folderId],
      )
      expect(bareRows.map((row) => row.id)).toEqual(byTreeOrder)

      const byName = [named, unnamed, unsized, last]
      expect(await list('name', false)).toEqual(byName)
      expect(await list('name', true)).toEqual([...byName].reverse())

      expect(await list('size', false)).toEqual([unnamed, last, named, unsized])
      expect(await list('size', true)).toEqual([named, last, unnamed, unsized])

      expect(await list('content_type', false)).toEqual([
        named,
        ...pngTie,
        last,
      ])
      expect(await list('content_type', true)).toEqual([last, ...pngTie, named])

      const byCreation = [named, last, unnamed, unsized]
      expect(await list('created_at', false)).toEqual(byCreation)
      expect(await list('created_at', true)).toEqual([...byCreation].reverse())
    }))

  test('search returns flat matches across folders and ignores the parent filter', () =>
    withRootDb(async (client) => {
      const heroAsset = await seedGalleryAsset(client)
      const bannerAsset = await seedGalleryAsset(client)
      const meadowAsset = await seedGalleryAsset(client)
      await becomeUser(client)

      const folderOne = await addFolder(client, 'search-one')
      const folderTwo = await addFolder(client, 'search-two', {
        orderIndex: 'a1',
      })
      const bannerNode = await addAssetNode(client, {
        parentId: folderTwo,
        slug: 'clifftop-banner.png',
        assetId: bannerAsset,
        name: 'Clifftop Banner',
      })
      const heroNode = await addAssetNode(client, {
        parentId: folderOne,
        slug: 'clifftop-hero.png',
        assetId: heroAsset,
        name: 'Clifftop Hero',
      })
      const meadowNode = await addAssetNode(client, {
        slug: 'meadow.png',
        assetId: meadowAsset,
        name: 'Meadow',
      })

      expect(
        await galleryIds(client, {
          parentId: folderOne,
          search: 'clifftop',
          sort: 'name',
          desc: false,
        }),
      ).toEqual([bannerNode, heroNode])
      expect(await galleryIds(client, { search: 'cliff ban' })).toEqual([
        bannerNode,
      ])
      expect(await galleryIds(client, { search: '   ' })).toEqual([meadowNode])
      expect(await galleryIds(client, { search: 'zzznope' })).toEqual([])
    }))

  test('users without asset permissions are refused, not served an empty gallery', () =>
    withRootDb(async (client) => {
      const assetId = await seedGalleryAsset(client)
      await becomeUser(client)
      const folderId = await addFolder(client, 'gallery-hidden')
      await addAssetNode(client, {
        parentId: folderId,
        slug: 'hidden.png',
        assetId,
      })

      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read', true)`,
      )

      // asset_folder_subtree is still RLS-gated and filters silently; the raise
      // below aborts the transaction, so assert the quiet path first.
      expect(await subtreeIds(client)).toEqual([])
      await expect(
        galleryIds(client, { parentId: folderId }),
      ).rejects.toMatchObject({ code: '42501' })
    }))

  test('anonymous callers are locked out at the database layer', async () => {
    await withAnonymous(async (client) => {
      // anon holds no grant on the readable_* views, so it is stopped a step
      // earlier than the permission check — 42501 either way.
      await expect(
        client.query(`select * from app_public.asset_folder_nodes()`),
      ).rejects.toMatchObject({ code: '42501' })
    })
    await withAnonymous(async (client) => {
      await expect(
        client.query(`select * from app_public.asset_folder_subtree()`),
      ).rejects.toThrow(/ltree|permission denied/iu)
    })
  })
})

describe('asset_subtree_nodes', () => {
  test('lists live assets at every depth beneath the root', () =>
    withRootDb(async (client) => {
      const rootAsset = await seedGalleryAsset(client)
      const childAsset = await seedGalleryAsset(client)
      const deepAsset = await seedGalleryAsset(client)
      const deletedAsset = await seedGalleryAsset(client)
      const pendingAsset = await seedGalleryAsset(client)
      await becomeUser(client)

      const folderId = await addFolder(client, 'subtree-folder')
      const subId = await addFolder(client, 'subtree-sub', {
        parentId: folderId,
        orderIndex: 'a2',
      })
      const rootNode = await addAssetNode(client, {
        slug: 'root.png',
        assetId: rootAsset,
        orderIndex: 'a5',
      })
      const childNode = await addAssetNode(client, {
        parentId: folderId,
        slug: 'child.png',
        assetId: childAsset,
      })
      await addAssetNode(client, {
        parentId: folderId,
        slug: 'in-flight.png',
        assetId: pendingAsset,
        orderIndex: 'a1',
      })
      const deepNode = await addAssetNode(client, {
        parentId: subId,
        slug: 'deep.png',
        assetId: deepAsset,
      })
      await addAssetNode(client, {
        parentId: subId,
        slug: 'deleted.png',
        assetId: deletedAsset,
        orderIndex: 'a1',
      })

      await becomeOwner(client)
      await client.query(
        `update app_public.asset set deleted_at = now() where id = $1`,
        [deletedAsset],
      )
      await client.query(
        `update app_public.asset set state = 'pending' where id = $1`,
        [pendingAsset],
      )
      await becomeUser(client)

      expect(await subtreeAssetIds(client)).toEqual([
        childNode,
        deepNode,
        rootNode,
      ])
      expect(await subtreeAssetIds(client, folderId)).toEqual([
        childNode,
        deepNode,
      ])
      expect(await subtreeAssetIds(client, subId)).toEqual([deepNode])
      expect(await galleryIds(client, { parentId: folderId })).toEqual([
        childNode,
      ])
    }))

  test('narrows to the requested categories', () =>
    withRootDb(async (client) => {
      const imageAsset = await seedGalleryAsset(client)
      const videoAsset = await seedGalleryAsset(client, {
        contentType: 'video/mp4',
      })
      const fileAsset = await seedGalleryAsset(client, {
        contentType: 'application/pdf',
      })
      await becomeUser(client)

      const folderId = await addFolder(client, 'subtree-categories')
      const subId = await addFolder(client, 'subtree-categories-sub', {
        parentId: folderId,
        orderIndex: 'a1',
      })
      const imageNode = await addAssetNode(client, {
        parentId: folderId,
        slug: 'photo.png',
        assetId: imageAsset,
      })
      const videoNode = await addAssetNode(client, {
        parentId: subId,
        slug: 'clip.mp4',
        assetId: videoAsset,
      })
      await addAssetNode(client, {
        parentId: subId,
        slug: 'sheet.pdf',
        assetId: fileAsset,
        orderIndex: 'a1',
      })

      expect(await subtreeAssetIds(client, folderId, ['image'])).toEqual([
        imageNode,
      ])
      expect(
        await subtreeAssetIds(client, folderId, ['image', 'video']),
      ).toEqual([imageNode, videoNode])
    }))

  test('users without asset permissions are refused, not served an empty tree', () =>
    withRootDb(async (client) => {
      const assetId = await seedGalleryAsset(client)
      await becomeUser(client)
      const folderId = await addFolder(client, 'subtree-hidden')
      await addAssetNode(client, {
        parentId: folderId,
        slug: 'hidden.png',
        assetId,
      })

      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read', true)`,
      )

      await expect(subtreeAssetIds(client)).rejects.toMatchObject({
        code: '42501',
      })
    }))
})

describe('asset_folder_subtree', () => {
  test('returns only folders with root and depth scoping', () =>
    withRootDb(async (client) => {
      const assetId = await seedGalleryAsset(client)
      await becomeUser(client)

      const rootA = await addFolder(client, 'ftree-a', { orderIndex: 'a0' })
      const child = await addFolder(client, 'ftree-a-child', {
        parentId: rootA,
      })
      const grand = await addFolder(client, 'ftree-a-grand', {
        parentId: child,
      })
      const rootB = await addFolder(client, 'ftree-b', { orderIndex: 'a5' })
      await addAssetNode(client, {
        parentId: rootA,
        slug: 'inside.png',
        assetId,
        orderIndex: 'a1',
      })

      expect(await subtreeIds(client)).toEqual([rootA, child, grand, rootB])
      expect(await subtreeIds(client, rootA)).toEqual([rootA, child, grand])
      expect(await subtreeIds(client, rootA, 1)).toEqual([rootA, child])
      expect(await subtreeIds(client, null, 1)).toEqual([rootA, rootB])
      expect(await subtreeIds(client, child)).toEqual([child, grand])
    }))
})
