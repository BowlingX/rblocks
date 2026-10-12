import type { PoolClient } from 'pg'

import { itemReference, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'
import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import * as z from 'zod'

import {
  createItem,
  deleteItem,
  rejectionOf,
  restoreItem,
  updateItem,
} from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import { withOwner } from '../helpers/pg-session.js'
import { withPublisher } from '../helpers/publish.js'
import { committed, dropItems, race } from '../helpers/races.js'

const categories = defineCollection({
  name: 'tree-categories',
  titleField: 'name',
  parentField: 'parent',
  fields: z.object({
    name: field.string(),
    parent: reference('tree-categories', { index: true }),
  }),
})

const parentRef = (id: string) => itemReference('tree-categories', id)

const category = (name: string, parent: string | null = null) => ({
  name,
  parent: parent ? parentRef(parent) : null,
})

async function begin(client: PoolClient) {
  await syncIndexSpec(client, { collections: [categories] })
}

/** The distinct deletion times of the items, null for those not deleted. */
async function deletedAt(client: PoolClient, ids: readonly string[]) {
  const { rows } = await client.query<{ deleted_at: Date | null }>(
    `select distinct deleted_at from app_public.collection_item where id = any ($1::uuid[])`,
    [ids],
  )
  return rows.map((row) => row.deleted_at)
}

async function dataOf(client: PoolClient, id: string) {
  const { rows } = await client.query<{ data: Record<string, unknown> }>(
    'select data from app_public.collection_item where id = $1',
    [id],
  )
  return rows[0]?.data
}

const detailOf = (error: { detail: string }) =>
  JSON.parse(error.detail) as { reason: string; field?: string }

describe('tree collections', () => {
  test('rejects an item as its own parent', () =>
    withPublisher(async (client) => {
      await begin(client)
      const root = await createItem(client, 'tree-categories', category('Root'))
      const error = await rejectionOf(
        updateItem(client, root.id, category('Root', root.id)),
      )
      expect(error.code).toBe('BL017')
      expect(detailOf(error)).toMatchObject({ field: 'parent', reason: 'self' })
    }))

  test('rejects a parent that is no item of the collection', () =>
    withPublisher(async (client) => {
      await begin(client)
      const error = await rejectionOf(
        createItem(client, 'tree-categories', category('Child', randomUUID())),
      )
      expect(error.code).toBe('BL017')
      expect(detailOf(error).reason).toBe('missing')
    }))

  test('rejects a parent below the item', () =>
    withPublisher(async (client) => {
      await begin(client)
      const root = await createItem(client, 'tree-categories', category('Root'))
      const child = await createItem(
        client,
        'tree-categories',
        category('Child', root.id),
      )
      const error = await rejectionOf(
        updateItem(client, root.id, category('Root', child.id)),
      )
      expect(error.code).toBe('BL017')
      expect(detailOf(error).reason).toBe('cycle')
    }))

  test('trashes the items below a deleted item with it', () =>
    withPublisher(async (client) => {
      await begin(client)
      const root = await createItem(client, 'tree-categories', category('Root'))
      const child = await createItem(
        client,
        'tree-categories',
        category('Child', root.id),
      )
      const leaf = await createItem(
        client,
        'tree-categories',
        category('Leaf', child.id),
      )
      await deleteItem(client, root.id)
      expect(await deletedAt(client, [root.id, child.id, leaf.id])).toEqual([
        expect.any(Date),
      ])
    }))

  test('restores the items deleted with an item, leaving those deleted earlier in the trash', () =>
    withPublisher(async (client) => {
      await begin(client)
      const root = await createItem(client, 'tree-categories', category('Root'))
      const child = await createItem(
        client,
        'tree-categories',
        category('Child', root.id),
      )
      const earlier = await createItem(
        client,
        'tree-categories',
        category('Earlier', root.id),
      )
      await deleteItem(client, earlier.id)
      await withOwner(client, () =>
        client.query(
          `update app_public.collection_item set deleted_at = deleted_at - interval '1 minute' where id = $1`,
          [earlier.id],
        ),
      )
      await deleteItem(client, root.id)
      await restoreItem(client, root.id)
      expect(await deletedAt(client, [root.id, child.id])).toEqual([null])
      expect(await deletedAt(client, [earlier.id])).toEqual([expect.any(Date)])
    }))

  test('asks for a new place when the parent of a restored item is gone', () =>
    withPublisher(async (client) => {
      await begin(client)
      const root = await createItem(client, 'tree-categories', category('Root'))
      const child = await createItem(
        client,
        'tree-categories',
        category('Child', root.id),
      )
      await deleteItem(client, child.id)
      await deleteItem(client, root.id)
      const error = await rejectionOf(restoreItem(client, child.id))
      expect(error.code).toBe('BL020')
    }))

  test('restores an item with the items below it under a new parent or at the top level', () =>
    withPublisher(async (client) => {
      await begin(client)
      const root = await createItem(client, 'tree-categories', category('Root'))
      const other = await createItem(
        client,
        'tree-categories',
        category('Other'),
      )
      const child = await createItem(
        client,
        'tree-categories',
        category('Child', root.id),
      )
      const leaf = await createItem(
        client,
        'tree-categories',
        category('Leaf', child.id),
      )
      await deleteItem(client, child.id)
      await deleteItem(client, root.id)
      await restoreItem(client, child.id, { parent: other.id })
      expect((await dataOf(client, child.id))?.['parent']).toEqual(
        parentRef(other.id),
      )
      expect(await deletedAt(client, [child.id, leaf.id])).toEqual([null])
      await deleteItem(client, child.id)
      await restoreItem(client, child.id, { toRoot: true })
      expect((await dataOf(client, child.id))?.['parent']).toBeNull()
    }))

  test('rejects restoring an item below an item restored with it', () =>
    withPublisher(async (client) => {
      await begin(client)
      const root = await createItem(client, 'tree-categories', category('Root'))
      const child = await createItem(
        client,
        'tree-categories',
        category('Child', root.id),
      )
      await deleteItem(client, root.id)
      const error = await rejectionOf(
        restoreItem(client, root.id, { parent: child.id }),
      )
      expect(error.code).toBe('BL017')
    }))

  test('refuses to trash more than 10,000 items at once', () =>
    withPublisher(async (client) => {
      await begin(client)
      const root = await createItem(client, 'tree-categories', category('Root'))
      await client.query(
        `select app_public.import_collection_items('tree-categories', $1::jsonb)`,
        [
          JSON.stringify(
            Array.from({ length: 10_000 }, (_, index) =>
              category(`Child ${index}`, root.id),
            ),
          ),
        ],
      )
      const error = await rejectionOf(deleteItem(client, root.id))
      expect(error.code).toBe('BL019')
    }))

  test('lists the usages of the items a delete takes along, leaving out those among them', () =>
    withPublisher(async (client) => {
      await begin(client)
      const root = await createItem(client, 'tree-categories', category('Root'))
      const child = await createItem(
        client,
        'tree-categories',
        category('Child', root.id),
      )
      await createItem(client, 'tree-categories', {
        ...category('Elsewhere'),
        related: parentRef(child.id),
      })
      const { rows } = await client.query<{ item_id: string }>(
        `select item_id from app_public.collection_item_usages($1)`,
        [[root.id]],
      )
      expect(rows.map((row) => row.item_id)).toEqual([child.id])
    }))

  test('checks the parents of imported items', () =>
    withPublisher(async (client) => {
      await begin(client)
      const error = await rejectionOf(
        client.query(
          `select app_public.import_collection_items('tree-categories', $1::jsonb)`,
          [JSON.stringify([category('Root'), category('Child', randomUUID())])],
        ),
      )
      expect(error.code).toBe('BL017')
    }))

  test('reindexes a collection that becomes a tree, making items whose parent is gone roots', () =>
    withPublisher(async (client) => {
      await syncIndexSpec(client, {
        collections: [
          defineCollection({ ...categories, parentField: undefined }),
        ],
      })
      const orphan = await createItem(
        client,
        'tree-categories',
        category('Orphan', randomUUID()),
      )
      expect(await syncIndexSpec(client, { collections: [categories] })).toBe(1)
      await withOwner(client, () =>
        client.query(
          `select app_private.reindex_collection_batch(collection_id, null, 100),
             app_private.finish_collection_reindex(collection_id)
           from app_public.collection_item where id = $1`,
          [orphan.id],
        ),
      )
      expect((await dataOf(client, orphan.id))?.['parent']).toBeNull()
    }))

  test('makes items whose parent is gone roots when a reindex finishes', () =>
    withPublisher(async (client) => {
      await begin(client)
      const child = await createItem(
        client,
        'tree-categories',
        category('Child'),
      )
      await withOwner(client, async () => {
        await client.query(
          `update app_public.collection_item set data = $2::jsonb where id = $1`,
          [child.id, JSON.stringify(category('Child', randomUUID()))],
        )
        await client.query(
          `select app_private.finish_collection_reindex(collection_id)
           from app_public.collection_item where id = $1`,
          [child.id],
        )
      })
      expect((await dataOf(client, child.id))?.['parent']).toBeNull()
    }))
})

const committedTree = (names: readonly string[]) =>
  committed(async (client) => {
    await begin(client)
    const ids: string[] = []
    for (const name of names) {
      ids.push((await createItem(client, 'tree-categories', category(name))).id)
    }
    return ids
  })

describe('tree collection races', () => {
  test('lets only one of two crossing moves through, without a deadlock', async () => {
    const [a, b] = await committedTree(['A', 'B'])
    try {
      const error = await race(
        (client) => updateItem(client, a!, category('A', b)),
        (client) => updateItem(client, b!, category('B', a)),
      )
      expect(error?.code).toBe('BL017')
      expect(detailOf(error!).reason).toBe('cycle')
    } finally {
      await dropItems([a!, b!])
    }
  })

  test('leaves no orphan when an item moves below a parent that is being deleted', async () => {
    const [parent, child] = await committedTree(['Parent', 'Child'])
    try {
      const error = await race(
        (client) => deleteItem(client, parent!),
        (client) => updateItem(client, child!, category('Child', parent)),
      )
      expect(error?.code).toBe('BL017')
      expect(detailOf(error!).reason).toBe('missing')
    } finally {
      await dropItems([parent!, child!])
    }
  })

  test('rejects a restore below a parent that is being deleted', async () => {
    const [parent, item] = await committedTree(['Parent', 'Item'])
    await committed((client) => deleteItem(client, item!))
    try {
      const error = await race(
        (client) => deleteItem(client, parent!),
        (client) => restoreItem(client, item!, { parent }),
      )
      expect(error?.code).toBe('BL017')
      expect(detailOf(error!).reason).toBe('missing')
    } finally {
      await dropItems([parent!, item!])
    }
  })
})
