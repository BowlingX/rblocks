import type { PoolClient } from 'pg'

import { itemReference, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'
import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import * as z from 'zod'

import { createItem, rejectionOf } from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import {
  openOwnerClient,
  openTestClient,
  withOwner,
} from '../helpers/pg-session.js'
import { becomePublisher, withPublisher } from '../helpers/publish.js'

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

function update(client: PoolClient, id: string, data: object) {
  return client.query(
    `select app_public.update_collection_item($1, $2::jsonb, revision)
     from app_public.collection_item where id = $1`,
    [id, JSON.stringify(data)],
  )
}

function remove(client: PoolClient, id: string) {
  return client.query(
    `select app_public.delete_collection_item($1, revision)
     from app_public.collection_item where id = $1`,
    [id],
  )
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
        update(client, root.id, category('Root', root.id)),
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
        update(client, root.id, category('Root', child.id)),
      )
      expect(error.code).toBe('BL017')
      expect(detailOf(error).reason).toBe('cycle')
    }))

  test('blocks deleting an item with child items', () =>
    withPublisher(async (client) => {
      await begin(client)
      const root = await createItem(client, 'tree-categories', category('Root'))
      await createItem(client, 'tree-categories', category('Child', root.id))
      const error = await rejectionOf(remove(client, root.id))
      expect(error.code).toBe('BL018')
      expect(JSON.parse(error.detail)).toEqual({ reason: 'children', count: 1 })
    }))

  test('restores an item whose parent was deleted as a root', () =>
    withPublisher(async (client) => {
      await begin(client)
      const root = await createItem(client, 'tree-categories', category('Root'))
      const child = await createItem(
        client,
        'tree-categories',
        category('Child', root.id),
      )
      await remove(client, child.id)
      await remove(client, root.id)
      await client.query(
        `select app_public.restore_collection_item($1, revision)
         from app_public.collection_item where id = $1`,
        [child.id],
      )
      expect((await dataOf(client, child.id))?.['parent']).toBeNull()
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

/** Items of the tree collection in their own committed transaction, for races between connections. */
async function committedTree(names: readonly string[]) {
  await using setup = await openTestClient()
  await setup.client.query('begin')
  await becomePublisher(setup.client)
  await begin(setup.client)
  const ids: string[] = []
  for (const name of names) {
    ids.push(
      (await createItem(setup.client, 'tree-categories', category(name))).id,
    )
  }
  await setup.client.query('commit')
  return ids
}

async function dropTree(ids: readonly string[]) {
  await using owner = await openOwnerClient()
  await owner.client.query(
    'delete from app_public.collection_item where id = any ($1::uuid[])',
    [ids],
  )
}

/** Runs `first` in an open transaction, starts `second` on another connection, then commits `first`; returns how `second` ended. */
async function race(
  first: (client: PoolClient) => Promise<unknown>,
  second: (client: PoolClient) => Promise<unknown>,
) {
  await using a = await openTestClient()
  await using b = await openTestClient()
  await a.client.query('begin')
  await becomePublisher(a.client)
  await first(a.client)
  await b.client.query('begin')
  await b.client.query(`set local lock_timeout = '5s'`)
  await becomePublisher(b.client)
  const outcome = second(b.client).then(
    () => null,
    (error: unknown) => error as { code: string; detail: string },
  )
  await new Promise((resolve) => setTimeout(resolve, 300))
  await a.client.query('commit')
  const error = await outcome
  await b.client.query(error ? 'rollback' : 'commit')
  return error
}

describe('tree collection races', () => {
  test('lets only one of two crossing moves through, without a deadlock', async () => {
    const [a, b] = await committedTree(['A', 'B'])
    try {
      const error = await race(
        (client) => update(client, a!, category('A', b)),
        (client) => update(client, b!, category('B', a)),
      )
      expect(error?.code).toBe('BL017')
      expect(detailOf(error!).reason).toBe('cycle')
    } finally {
      await dropTree([a!, b!])
    }
  })

  test('leaves no orphan when an item moves below a parent that is being deleted', async () => {
    const [parent, child] = await committedTree(['Parent', 'Child'])
    try {
      const error = await race(
        (client) => remove(client, parent!),
        (client) => update(client, child!, category('Child', parent)),
      )
      expect(error?.code).toBe('BL017')
      expect(detailOf(error!).reason).toBe('missing')
    } finally {
      await dropTree([parent!, child!])
    }
  })
})
