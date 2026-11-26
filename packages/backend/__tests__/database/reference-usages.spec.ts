import type { PoolClient } from 'pg'

import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import { addAssetFolder, addAssetNode } from '../helpers/asset-tree.js'
import { withUser } from '../helpers/pg-session.js'
import { baselineVariantId } from '../helpers/publish.js'
import { deleteTreeNode, makePage, makeSymbol } from '../helpers/restore.js'
import { seedImageAsset } from '../helpers/storage.js'
import { addTreeNode } from '../helpers/tree.js'

async function reference(
  client: PoolClient,
  documentId: string,
  refs: [kind: 'asset' | 'link' | 'symbol', id: string][],
) {
  const variantId = await baselineVariantId(client, documentId)
  await client.query(
    `select app_private.sync_variant_refs($1, $2::app_public.reference_kind[], $3::uuid[])`,
    [variantId, refs.map(([kind]) => kind), refs.map(([, id]) => id)],
  )
  return variantId
}

async function usages(
  client: PoolClient,
  nodeIds: string[] | null,
  danglingOnly: boolean | null = true,
) {
  const { rows } = await client.query<{
    variant_id: string
    kind: string
    target: string
  }>(
    `select variant_id, kind::text, coalesce(asset_id, document_id) as target
     from app_public.tree_node_usages($1, $2)
     order by target`,
    [nodeIds, danglingOnly],
  )
  return rows
}

describe('tree_node_usages', () => {
  test('a page subtree lists outside references and skips those between its own pages', () =>
    withUser(async (client) => {
      const parent = await makePage(client, 'usage-parent')
      const childNode = await addTreeNode(client, parent.nodeId, 'usage-child')
      const child = { nodeId: childNode.id, documentId: childNode.document_id! }
      const outside = await makePage(client, 'usage-outside')
      const symbol = await makeSymbol(client, 'usage-symbol')

      await reference(client, child.documentId, [['link', parent.documentId]])
      const outsideVariant = await reference(client, outside.documentId, [
        ['link', child.documentId],
      ])
      const symbolVariant = await reference(client, symbol.documentId, [
        ['link', parent.documentId],
      ])

      expect(
        (await usages(client, [parent.nodeId])).toSorted((a, b) =>
          a.variant_id.localeCompare(b.variant_id),
        ),
      ).toEqual(
        [
          {
            variant_id: outsideVariant,
            kind: 'link',
            target: child.documentId,
          },
          {
            variant_id: symbolVariant,
            kind: 'link',
            target: parent.documentId,
          },
        ].toSorted((a, b) => a.variant_id.localeCompare(b.variant_id)),
      )
      expect(await usages(client, [child.nodeId])).toEqual([
        { variant_id: outsideVariant, kind: 'link', target: child.documentId },
      ])
    }))

  test('a symbol node lists the pages embedding it', () =>
    withUser(async (client) => {
      const symbol = await makeSymbol(client, 'usage-embedded')
      const page = await makePage(client, 'usage-embedding')
      const variantId = await reference(client, page.documentId, [
        ['symbol', symbol.documentId],
      ])

      expect(await usages(client, [symbol.nodeId])).toEqual([
        { variant_id: variantId, kind: 'symbol', target: symbol.documentId },
      ])
    }))

  test('an asset folder skips assets another node still places and sources in the trash', () =>
    withUser(async (client) => {
      const folder = await addAssetFolder(client, 'usage-folder')
      const kept = await seedImageAsset(client)
      const placedTwice = await seedImageAsset(client)
      await addAssetNode(client, {
        slug: 'kept.png',
        assetId: kept,
        parentId: folder,
      })
      await addAssetNode(client, {
        slug: 'placed.png',
        assetId: placedTwice,
        parentId: folder,
        orderIndex: 'a1',
      })
      await addAssetNode(client, {
        slug: 'elsewhere.png',
        assetId: placedTwice,
      })

      const page = await makePage(client, 'usage-assets')
      const trashed = await makePage(client, 'usage-trashed')
      const variantId = await reference(client, page.documentId, [
        ['asset', kept],
        ['asset', placedTwice],
      ])
      await reference(client, trashed.documentId, [['asset', kept]])
      await deleteTreeNode(client, trashed.nodeId)

      const dangling = [{ variant_id: variantId, kind: 'asset', target: kept }]
      expect(await usages(client, [folder])).toEqual(dangling)
      expect(await usages(client, [folder], null)).toEqual(dangling)
      expect(await usages(client, [folder], false)).toEqual(
        [kept, placedTwice]
          .toSorted()
          .map((target) => ({ variant_id: variantId, kind: 'asset', target })),
      )
    }))

  test('several nodes list the usages of all their subtrees once', () =>
    withUser(async (client) => {
      const parent = await makePage(client, 'union-parent')
      const child = await addTreeNode(client, parent.nodeId, 'union-child')
      const sibling = await makePage(client, 'union-sibling')
      const outside = await makePage(client, 'union-outside')
      const targets = [
        parent.documentId,
        child.document_id!,
        sibling.documentId,
      ]
      const variantId = await reference(
        client,
        outside.documentId,
        targets.map((target): ['link', string] => ['link', target]),
      )

      expect(
        await usages(client, [
          parent.nodeId,
          child.id,
          sibling.nodeId,
          sibling.nodeId,
        ]),
      ).toEqual(
        targets
          .toSorted()
          .map((target) => ({ variant_id: variantId, kind: 'link', target })),
      )
    }))

  test('an asset placed in two folders dangles once both are passed', () =>
    withUser(async (client) => {
      const first = await addAssetFolder(client, 'usage-first')
      const second = await addAssetFolder(client, 'usage-second', {
        orderIndex: 'a1',
      })
      const shared = await seedImageAsset(client)
      const placedOutside = await seedImageAsset(client)
      const sharedNodes: string[] = []
      for (const parentId of [first, second]) {
        sharedNodes.push(
          await addAssetNode(client, {
            slug: 'shared.png',
            assetId: shared,
            parentId,
          }),
        )
        await addAssetNode(client, {
          slug: 'outside.png',
          assetId: placedOutside,
          parentId,
          orderIndex: 'a1',
        })
      }
      await addAssetNode(client, {
        slug: 'outside.png',
        assetId: placedOutside,
        orderIndex: 'a2',
      })

      const page = await makePage(client, 'usage-shared')
      const variantId = await reference(client, page.documentId, [
        ['asset', shared],
        ['asset', placedOutside],
      ])
      const sharedUsage = {
        variant_id: variantId,
        kind: 'asset',
        target: shared,
      }

      expect(await usages(client, [first])).toEqual([])
      expect(await usages(client, [second])).toEqual([])
      expect(await usages(client, [first, second])).toEqual([sharedUsage])
      expect(await usages(client, sharedNodes)).toEqual([sharedUsage])
      expect(await usages(client, [first, second], false)).toEqual(
        [shared, placedOutside]
          .toSorted()
          .map((target) => ({ variant_id: variantId, kind: 'asset', target })),
      )
    }))

  test('references between the passed subtrees are skipped', () =>
    withUser(async (client) => {
      const first = await makePage(client, 'between-first')
      const second = await makePage(client, 'between-second')
      const outside = await makePage(client, 'between-outside')
      const firstVariant = await reference(client, first.documentId, [
        ['link', second.documentId],
      ])
      await reference(client, second.documentId, [['link', first.documentId]])
      const outsideVariant = await reference(client, outside.documentId, [
        ['link', first.documentId],
      ])

      expect(await usages(client, [first.nodeId, second.nodeId])).toEqual([
        { variant_id: outsideVariant, kind: 'link', target: first.documentId },
      ])
      expect(await usages(client, [second.nodeId])).toEqual([
        { variant_id: firstVariant, kind: 'link', target: second.documentId },
      ])
    }))

  test('unknown nodes are ignored and no nodes have no usages', () =>
    withUser(async (client) => {
      const symbol = await makeSymbol(client, 'usage-known')
      const page = await makePage(client, 'usage-knowing')
      const variantId = await reference(client, page.documentId, [
        ['symbol', symbol.documentId],
      ])

      expect(await usages(client, [])).toEqual([])
      expect(await usages(client, null)).toEqual([])
      expect(await usages(client, [randomUUID()])).toEqual([])
      expect(await usages(client, [randomUUID(), symbol.nodeId])).toEqual([
        { variant_id: variantId, kind: 'symbol', target: symbol.documentId },
      ])
    }))

  test('nodes of several trees are refused', () =>
    withUser(async (client) => {
      const page = await makePage(client, 'usage-mixed')
      const symbol = await makeSymbol(client, 'usage-mixed')
      const folder = await addAssetFolder(client, 'usage-mixed')

      await expect(
        usages(client, [page.nodeId, symbol.nodeId, folder]),
      ).rejects.toMatchObject({ code: 'BL013' })
    }))

  test('requires content_read', () =>
    withUser(async (client) => {
      const page = await makePage(client, 'usage-restricted')
      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read_published asset_read', true)`,
      )

      await expect(usages(client, [page.nodeId])).rejects.toThrow(
        'content_read permission required',
      )
    }))

  test('asset nodes also require asset_read', () =>
    withUser(async (client) => {
      const page = await makePage(client, 'usage-readable')
      const folder = await addAssetFolder(client, 'usage-unreadable')
      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read', true)`,
      )

      expect(await usages(client, [page.nodeId])).toEqual([])
      await expect(usages(client, [folder])).rejects.toThrow(
        'asset_read permission required',
      )
    }))
})
