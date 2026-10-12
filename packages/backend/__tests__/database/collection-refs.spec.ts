import type { PoolClient } from 'pg'

import { defineCollection, field } from '@rblocks/core/schema'
import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import * as z from 'zod'

import { addAssetNode } from '../helpers/asset-tree.js'
import { createItem } from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import { becomeOwner, withOwner, withRootDb } from '../helpers/pg-session.js'
import {
  baselineVariantId,
  becomePublisher,
  currentDraftId,
  submitAndApplyDraft,
  withPublisher,
} from '../helpers/publish.js'
import { makePage } from '../helpers/restore.js'
import { seedImageAsset } from '../helpers/storage.js'
import {
  createSyncedVariant,
  primeDefaultVariantCache,
} from '../helpers/tree.js'

const categories = defineCollection({
  name: 'categories',
  titleField: 'name',
  publishable: true,
  fields: z.object({ name: field.string() }),
})

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  publishable: true,
  fields: z.object({ title: field.string() }),
})

const notes = defineCollection({
  name: 'notes',
  titleField: 'title',
  fields: z.object({ title: field.string() }),
})

const itemRef = (id: string) => ({ $item: true, collection: 'categories', id })
const assetRef = (id: string) => ({ $asset: true, id, kind: 'image' })

async function begin(client: PoolClient) {
  await syncIndexSpec(client, { collections: [categories, posts, notes] })
}

async function refs(client: PoolClient, sourceItemId: string) {
  const { rows } = await client.query<{
    kind: string
    target: string
    in_draft: boolean
    in_published: boolean
  }>(
    `select kind::text, coalesce(asset_id, document_id, item_id) as target, in_draft, in_published
     from app_public.content_ref where source_item_id = $1 order by kind, target`,
    [sourceItemId],
  )
  return rows
}

async function update(client: PoolClient, id: string, data: object) {
  await client.query(
    `select app_public.update_collection_item($1, $2::jsonb, revision)
     from app_public.collection_item where id = $1`,
    [id, JSON.stringify(data)],
  )
}

async function pendingOps(client: PoolClient) {
  const { rows } = await client.query<{ id: string; target_id: string }>(
    `select id, target_id from app_public.publish_operation
     where publish_id = $1 and status = 'pending'`,
    [await currentDraftId(client)],
  )
  return rows
}

async function warnings(client: PoolClient, opIds: string[] | null) {
  const { rows } = await client.query<{ source: string; item: string }>(
    `select coalesce(variant_id, source_item_id) as source, item_id as item
     from app_public.publish_reference_warnings($1, $2::uuid[])`,
    [await currentDraftId(client), opIds],
  )
  return rows
}

describe('collection item references', () => {
  test('tracks the draft references of item data and makes them live with the item', async () => {
    await withRootDb(async (client) => {
      const [cover, inline] = [
        await seedImageAsset(client),
        await seedImageAsset(client),
      ]
      await becomeOwner(client)
      await becomePublisher(client)
      await begin(client)
      const category = await createItem(client, 'categories', {
        name: 'Travel',
      })
      const post = await createItem(client, 'posts', {
        title: 'Hello',
        category: itemRef(category.id),
        cover: assetRef(cover),
        body: {
          type: 'doc',
          content: [{ type: 'asset', attrs: { id: inline } }],
        },
      })
      const draft = (target: string, kind: string) => ({
        kind,
        target,
        in_draft: true,
        in_published: false,
      })
      expect(await refs(client, post.id)).toEqual(
        expect.arrayContaining([
          draft(cover, 'asset'),
          draft(inline, 'asset'),
          draft(category.id, 'item'),
        ]),
      )

      await update(client, post.id, {
        title: 'Hello',
        category: itemRef(category.id),
      })
      expect(await refs(client, post.id)).toEqual([draft(category.id, 'item')])

      await submitAndApplyDraft(client)
      expect(await refs(client, post.id)).toEqual([
        {
          kind: 'item',
          target: category.id,
          in_draft: true,
          in_published: true,
        },
      ])
    })
  })

  test('tracks the items a page references, also in variants seeded from it', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const category = await createItem(client, 'categories', {
        name: 'Travel',
      })
      const page = await makePage(client, 'item-page')
      await client.query(
        `select app_private.sync_variant_refs($1, '{item}', array[$2::uuid])`,
        [await baselineVariantId(client, page.documentId), category.id],
      )
      await createSyncedVariant(client, page.documentId, 'Seeded')
      const { rows } = await client.query<{ variant_id: string }>(
        'select variant_id from app_public.collection_item_usages(array[$1]::uuid[])',
        [category.id],
      )
      expect(rows).toHaveLength(2)
    })
  })

  test('makes the references of a collection without a publish flow live on write', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const category = await createItem(client, 'categories', {
        name: 'Travel',
      })
      const note = await createItem(client, 'notes', {
        title: 'n',
        category: itemRef(category.id),
      })
      expect(await refs(client, note.id)).toEqual([
        {
          kind: 'item',
          target: category.id,
          in_draft: true,
          in_published: true,
        },
      ])
    })
  })

  test('reads the items reference fields point at in field and list order, live ones for live reads', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const [news, travel, food] = [
        await createItem(client, 'categories', { name: 'News' }),
        await createItem(client, 'categories', { name: 'Travel' }),
        await createItem(client, 'categories', { name: 'Food' }),
      ]
      await withOwner(client, () =>
        client.query('select app_private.set_collection_items_live($1, true)', [
          [news.id, food.id],
        ]),
      )
      await createItem(client, 'notes', {
        title: 'n',
        category: itemRef(travel.id),
        related: [itemRef(food.id), itemRef(randomUUID()), itemRef(news.id)],
      })
      const referenced = async (published: boolean) => {
        const { rows } = await client.query<{ ids: string[] }>(
          `select array(
             select t.id from app_public.collection_item_referenced_items(i, array['category', 'related'], $1) t
           ) as ids
           from app_public.collection_items('notes', $1) i`,
          [published],
        )
        return rows[0]?.ids
      }
      expect(await referenced(false)).toEqual([travel.id, food.id, news.id])
      expect(await referenced(true)).toEqual([food.id, news.id])
    })
  })

  test('lists the usages of an item, skipping deleted referrers', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const category = await createItem(client, 'categories', {
        name: 'Travel',
      })
      const kept = await createItem(client, 'posts', {
        title: 'a',
        category: itemRef(category.id),
      })
      const dropped = await createItem(client, 'posts', {
        title: 'b',
        category: itemRef(category.id),
      })
      await client.query('select app_public.delete_collection_item($1, $2)', [
        dropped.id,
        dropped.revision,
      ])
      const { rows } = await client.query<{ source_item_id: string }>(
        'select source_item_id from app_public.collection_item_usages(array[$1]::uuid[])',
        [category.id],
      )
      expect(rows).toEqual([{ source_item_id: kept.id }])
    })
  })

  test('warns about references to items the publish leaves without a live state', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const category = await createItem(client, 'categories', {
        name: 'Travel',
      })
      const post = await createItem(client, 'posts', {
        title: 'a',
        category: itemRef(category.id),
      })
      const postOp = (await pendingOps(client)).find(
        (op) => op.target_id === post.id,
      )!

      expect(await warnings(client, [postOp.id])).toEqual([
        { source: post.id, item: category.id },
      ])
      expect(await warnings(client, null)).toEqual([])

      await submitAndApplyDraft(client)
      await client.query(
        'select app_public.delete_collection_item($1, revision) from app_public.collection_item where id = $1',
        [category.id],
      )
      await update(client, post.id, {
        title: 'b',
        category: itemRef(category.id),
      })
      expect(await warnings(client, null)).toEqual([
        { source: post.id, item: category.id },
      ])
    })
  })

  test('warns about links to pages the publish leaves unpublished', async () => {
    await withPublisher(async (client) => {
      const target = await makePage(client, 'link-target')
      const source = await makePage(client, 'link-source')
      await primeDefaultVariantCache(client, source.documentId)
      const sourceVariant = await baselineVariantId(client, source.documentId)
      await client.query(
        `select app_private.sync_variant_refs($1, '{link}', array[$2::uuid])`,
        [sourceVariant, target.documentId],
      )
      const sourceOp = (await pendingOps(client)).find(
        (op) => op.target_id === sourceVariant,
      )!

      expect(await warnings(client, [sourceOp.id])).toEqual([
        { source: sourceVariant, item: null },
      ])
      await primeDefaultVariantCache(client, target.documentId)
      expect(await warnings(client, null)).toEqual([])
    })
  })

  test('warns about links to pages the publish deletes', async () => {
    await withPublisher(async (client) => {
      const target = await makePage(client, 'deleted-target')
      const source = await makePage(client, 'deleted-source')
      await primeDefaultVariantCache(client, target.documentId)
      await submitAndApplyDraft(client)
      await client.query('select app_public.delete_tree_node($1)', [
        target.nodeId,
      ])
      await primeDefaultVariantCache(client, source.documentId, {
        hash: 'changed',
      })
      const sourceVariant = await baselineVariantId(client, source.documentId)
      await client.query(
        `select app_private.sync_variant_refs($1, '{link}', array[$2::uuid])`,
        [sourceVariant, target.documentId],
      )
      const sourceOp = (await pendingOps(client)).find(
        (op) => op.target_id === sourceVariant,
      )!

      expect(await warnings(client, [sourceOp.id])).toEqual([])
      expect(await warnings(client, null)).toEqual([
        { source: sourceVariant, item: null },
      ])
    })
  })

  test('counts items among the usages of an asset node', async () => {
    await withPublisher(async (client) => {
      await begin(client)
      const asset = await seedImageAsset(client)
      const node = await addAssetNode(client, {
        slug: 'cover.png',
        assetId: asset,
      })
      const post = await createItem(client, 'posts', {
        title: 'a',
        cover: assetRef(asset),
      })
      const { rows } = await client.query<{ source_item_id: string }>(
        'select source_item_id from app_public.tree_node_usages($1)',
        [node],
      )
      expect(rows).toEqual([{ source_item_id: post.id }])
    })
  })
})
