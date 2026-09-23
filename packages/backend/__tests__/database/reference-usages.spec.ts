import type { PoolClient } from 'pg'

import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import { addAssetFolder, addAssetNode } from '../helpers/asset-tree.js'
import { withOwner, withUser } from '../helpers/pg-session.js'
import { baselineVariantId } from '../helpers/publish.js'
import { deleteTreeNode, makePage, makeSymbol } from '../helpers/restore.js'
import { seedAssetRow } from '../helpers/storage.js'
import { addTreeNode } from '../helpers/tree.js'

async function seedAsset(client: PoolClient) {
  const id = randomUUID()
  await withOwner(client, () =>
    seedAssetRow(client, {
      id,
      state: 'ready',
      storageKey: `test/${id}`,
      contentType: 'image/png',
      sizeBytes: 100,
    }),
  )
  return id
}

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

async function usages(client: PoolClient, nodeId: string) {
  const { rows } = await client.query<{
    variant_id: string
    kind: string
    target: string
  }>(
    `select variant_id, kind::text, coalesce(asset_id, document_id) as target
     from app_public.tree_node_usages($1)`,
    [nodeId],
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
        (await usages(client, parent.nodeId)).toSorted((a, b) =>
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
      expect(await usages(client, child.nodeId)).toEqual([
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

      expect(await usages(client, symbol.nodeId)).toEqual([
        { variant_id: variantId, kind: 'symbol', target: symbol.documentId },
      ])
    }))

  test('an asset folder skips assets another node still places and sources in the trash', () =>
    withUser(async (client) => {
      const folder = await addAssetFolder(client, 'usage-folder')
      const kept = await seedAsset(client)
      const placedTwice = await seedAsset(client)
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

      expect(await usages(client, folder)).toEqual([
        { variant_id: variantId, kind: 'asset', target: kept },
      ])
    }))

  test('an unknown node has no usages', () =>
    withUser(async (client) => {
      expect(await usages(client, randomUUID())).toEqual([])
    }))

  test('requires content_read', () =>
    withUser(async (client) => {
      const page = await makePage(client, 'usage-restricted')
      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read_published asset_read', true)`,
      )

      await expect(usages(client, page.nodeId)).rejects.toThrow(
        'content_read permission required',
      )
    }))
})
