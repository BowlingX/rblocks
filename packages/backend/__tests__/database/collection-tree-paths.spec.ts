import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import {
  apply,
  begin,
  create,
  expectCanonical,
  flat,
  nameOrder,
  paths,
  publish,
  submit,
  topic,
  topics,
} from '../helpers/collection-trees.js'
import {
  deleteItem,
  rejectionOf,
  restoreItem,
  updateItem,
} from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import { withOwner } from '../helpers/pg-session.js'
import { withPublisher } from '../helpers/publish.js'
import { committed, dropItems, race } from '../helpers/races.js'

describe('tree paths', () => {
  test('stores the path, depth-first order and slug path of new items', () =>
    withPublisher(async (client) => {
      await begin(client)
      const travel = await create(client, topic('Travel'))
      await create(client, topic('Islands', travel.id))
      expect(await paths(client)).toEqual([
        { name: 'Travel', depth: 1, slug_path: 'travel' },
        { name: 'Islands', depth: 2, slug_path: 'travel/islands' },
      ])
      await expectCanonical(client)
    }))

  test('lists items depth-first, with equal order keys and keys that prefix each other', () =>
    withPublisher(async (client) => {
      await begin(client)
      const root = await create(client, topic('R'), 'a0')
      const a = await create(client, topic('A', root.id), 'a0')
      await create(client, topic('C', root.id), 'a0')
      await create(client, topic('B', root.id), 'a0V')
      await create(client, topic('A1', a.id), 'a0')
      expect(nameOrder(await paths(client))).toEqual(['R', 'A', 'A1', 'C', 'B'])
    }))

  test('rewrites the items below an item that moves or changes its slug', () =>
    withPublisher(async (client) => {
      await begin(client)
      const travel = await create(client, topic('Travel'), 'a0')
      const news = await create(client, topic('News'), 'a1')
      const islands = await create(client, topic('Islands', travel.id))
      await create(client, topic('Beaches', islands.id))
      await updateItem(client, islands.id, topic('Islands', news.id))
      await updateItem(client, news.id, { ...topic('News'), slug: 'press' })
      expect(await paths(client)).toEqual([
        { name: 'Travel', depth: 1, slug_path: 'travel' },
        { name: 'News', depth: 1, slug_path: 'press' },
        { name: 'Islands', depth: 2, slug_path: 'press/islands' },
        { name: 'Beaches', depth: 3, slug_path: 'press/islands/beaches' },
      ])
      await expectCanonical(client)
    }))

  test('moves a whole subtree in the depth-first order when an item is reordered', () =>
    withPublisher(async (client) => {
      await begin(client)
      await create(client, topic('A'), 'a0')
      const b = await create(client, topic('B'), 'a1')
      await create(client, topic('B1', b.id))
      await client.query(`select app_public.move_collection_item($1, 'Zz')`, [
        b.id,
      ])
      expect(nameOrder(await paths(client))).toEqual(['B', 'B1', 'A'])
      await expectCanonical(client)
    }))

  test('rejects a slug path another item holds and allows the slug below another parent', () =>
    withPublisher(async (client) => {
      await begin(client)
      const travel = await create(client, topic('Travel'))
      const news = await create(client, topic('News'))
      await create(client, topic('Islands', travel.id))
      await create(client, topic('Islands', news.id))
      const error = await rejectionOf(
        create(client, topic('Islands', travel.id)),
      )
      expect(error.code).toBe('BL015')
      expect(JSON.parse(error.detail)).toEqual([
        expect.objectContaining({
          field: 'slug',
          value: 'travel/islands',
          holderTitle: 'Islands',
        }),
      ])
    }))

  test('rejects an update to a slug path another item holds', () =>
    withPublisher(async (client) => {
      await begin(client)
      await create(client, topic('Travel'))
      const news = await create(client, topic('News'))
      const error = await rejectionOf(
        updateItem(client, news.id, { ...topic('News'), slug: 'travel' }),
      )
      expect(error.code).toBe('BL015')
    }))

  test('rejects imports that claim one slug path twice', () =>
    withPublisher(async (client) => {
      await begin(client)
      const error = await rejectionOf(
        client.query(
          `select app_public.import_collection_items('path-topics', $1::jsonb)`,
          [JSON.stringify([topic('Travel'), topic('Travel')])],
        ),
      )
      expect(error.code).toBe('BL015')
    }))

  test('rejects items deeper than 64 levels', () =>
    withPublisher(async (client) => {
      await begin(client)
      let parent: string | null = null
      for (let level = 1; level <= 64; level++) {
        // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop
        parent = (await create(client, topic(`L${level}`, parent))).id
      }
      const error = await rejectionOf(create(client, topic('Deep', parent)))
      expect(error.code).toBe('BL017')
      expect(JSON.parse(error.detail)).toMatchObject({ reason: 'depth' })
    }))

  test('clears the paths of deleted items and frees their slug path', () =>
    withPublisher(async (client) => {
      await begin(client)
      const travel = await create(client, topic('Travel'))
      const islands = await create(client, topic('Islands', travel.id))
      await deleteItem(client, islands.id)
      await create(client, topic('Islands', travel.id))
      expect(await paths(client)).toEqual([
        { name: 'Travel', depth: 1, slug_path: 'travel' },
        { name: 'Islands', depth: 2, slug_path: 'travel/islands' },
      ])
      await expectCanonical(client)
    }))

  test('rejects restoring a subtree whose slug paths other items took meanwhile', () =>
    withPublisher(async (client) => {
      await begin(client)
      const travel = await create(client, topic('Travel'))
      await create(client, topic('Islands', travel.id))
      await deleteItem(client, travel.id)
      await create(client, { ...topic('Trips'), slug: 'travel' })
      const error = await rejectionOf(restoreItem(client, travel.id))
      expect(error.code).toBe('BL015')
    }))

  test('builds paths when a collection becomes a tree and clears them when it stops being one', () =>
    withPublisher(async (client) => {
      await syncIndexSpec(client, { collections: [flat] })
      const travel = await create(client, topic('Travel'))
      await create(client, topic('Islands', travel.id))
      const reindex = () =>
        withOwner(client, () =>
          client.query(
            `select app_private.reindex_collection_batch(id, null, 100),
               app_private.finish_collection_reindex(id)
             from app_public.collection where name = 'path-topics'`,
          ),
        )
      expect(await paths(client)).toEqual([])
      expect(await syncIndexSpec(client, { collections: [topics] })).toBe(1)
      await reindex()
      expect(await paths(client)).toHaveLength(2)
      await expectCanonical(client)
      await syncIndexSpec(client, { collections: [flat] })
      await reindex()
      expect(await paths(client)).toEqual([])
    }))
})

describe('live tree paths', () => {
  async function chain(client: PoolClient) {
    const travel = await create(client, topic('Travel'))
    const islands = await create(client, topic('Islands', travel.id))
    const beaches = await create(client, topic('Beaches', islands.id))
    return { travel, islands, beaches }
  }

  test('places items published before their parent below it once the parent goes live', () =>
    withPublisher(async (client) => {
      await begin(client)
      const { islands } = await chain(client)
      await publish(client, [islands.id])
      expect(await paths(client, true)).toEqual([
        { name: 'Islands', depth: 1, slug_path: null },
      ])
      await publish(client, null, 1)
      expect(await paths(client, true)).toEqual([
        { name: 'Travel', depth: 1, slug_path: 'travel' },
        { name: 'Islands', depth: 2, slug_path: 'travel/islands' },
        { name: 'Beaches', depth: 3, slug_path: 'travel/islands/beaches' },
      ])
      expect((await paths(client, true)).map((row) => row.name)).toEqual(
        nameOrder(await paths(client)),
      )
      await expectCanonical(client, true)
    }))

  test('turns the live items below an unpublished item into roots without slug paths until it is back, naming the moved roots in the publish', () =>
    withPublisher(async (client) => {
      await begin(client)
      const { travel, islands } = await chain(client)
      await publish(client)
      await client.query(
        'select app_public.queue_collection_item_unpublish($1)',
        [travel.id],
      )
      await publish(client)
      expect(await paths(client, true)).toEqual([
        { name: 'Islands', depth: 1, slug_path: null },
        { name: 'Beaches', depth: 2, slug_path: null },
      ])
      await updateItem(client, travel.id, { ...topic('Travel'), name: 'Trips' })
      const publishId = await submit(client, null)
      await apply(client, publishId)
      const { rows } = await client.query(
        `select t.collection_item_ids
         from app_public.publish p, app_public.publish_affected_targets(p) t
         where p.id = $1`,
        [publishId],
      )
      expect(rows[0].collection_item_ids).toEqual(
        [travel.id, islands.id].toSorted(),
      )
      expect(await paths(client, true)).toEqual([
        { name: 'Trips', depth: 1, slug_path: 'travel' },
        { name: 'Islands', depth: 2, slug_path: 'travel/islands' },
        { name: 'Beaches', depth: 3, slug_path: 'travel/islands/beaches' },
      ])
      await expectCanonical(client, true)
    }))

  test('renames the live slug paths below a parent once its new slug is published', () =>
    withPublisher(async (client) => {
      await begin(client)
      const { travel } = await chain(client)
      await publish(client)
      await updateItem(client, travel.id, { ...topic('Travel'), slug: 'trips' })
      expect((await paths(client, true))[2]!.slug_path).toBe(
        'travel/islands/beaches',
      )
      await publish(client)
      expect((await paths(client, true))[2]!.slug_path).toBe(
        'trips/islands/beaches',
      )
      await expectCanonical(client, true)
    }))

  test('turns a live cycle left by a partial publish into roots without slug paths', () =>
    withPublisher(async (client) => {
      await begin(client)
      const a = await create(client, topic('A'), 'a0')
      const b = await create(client, topic('B'), 'a1')
      await updateItem(client, a.id, topic('A', b.id))
      await publish(client)
      await updateItem(client, a.id, topic('A'))
      await updateItem(client, b.id, topic('B', a.id))
      await publish(client, [b.id])
      expect(await paths(client, true)).toEqual([
        { name: 'A', depth: 1, slug_path: null },
        { name: 'B', depth: 1, slug_path: null },
      ])
      await expectCanonical(client, true)
    }))

  test('publishes items deeper than 64 live levels while an unpublished move keeps the draft shallower', () =>
    withPublisher(async (client) => {
      await begin(client)
      let parent: string | null = null
      for (let level = 1; level <= 30; level++) {
        // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop
        parent = (await create(client, topic(`L${level}`, parent))).id
      }
      const moved = await create(client, topic('Moved', parent))
      await publish(client)
      await updateItem(client, moved.id, topic('Moved'))
      const chain: string[] = []
      parent = moved.id
      for (let level = 1; level <= 40; level++) {
        // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop
        parent = (await create(client, topic(`C${level}`, parent))).id
        chain.push(parent)
      }
      const ops = await publish(client, chain)
      expect(new Set(ops.map((op) => op.status))).toEqual(new Set(['applied']))
    }))

  test('publishes two items that swap their slugs in one pass', () =>
    withPublisher(async (client) => {
      await begin(client)
      const a = await create(client, topic('A'), 'a0')
      const b = await create(client, topic('B'), 'a1')
      await publish(client)
      await updateItem(client, a.id, { ...topic('A'), slug: 'x' })
      await updateItem(client, b.id, { ...topic('B'), slug: 'a' })
      await updateItem(client, a.id, { ...topic('A'), slug: 'b' })
      const ops = await publish(client)
      expect(ops.map((op) => op.status)).toEqual(['applied', 'applied'])
      expect(await paths(client, true)).toEqual([
        { name: 'A', depth: 1, slug_path: 'b' },
        { name: 'B', depth: 1, slug_path: 'a' },
      ])
    }))

  test('fails only the operation of an item whose live slug path another live item holds', () =>
    withPublisher(async (client) => {
      await begin(client)
      const a = await create(client, topic('A'), 'a0')
      await publish(client)
      await updateItem(client, a.id, { ...topic('A'), slug: 'z' })
      const claimant = await create(client, topic('Other'), 'a1')
      await updateItem(client, claimant.id, { ...topic('Other'), slug: 'a' })
      const bystander = await create(client, topic('C'), 'a2')
      const ops = await publish(client, [claimant.id, bystander.id])
      expect(ops).toEqual([
        {
          target_id: claimant.id,
          status: 'failed',
          error_reason: 'Its live path a belongs to another live item',
        },
        { target_id: bystander.id, status: 'applied', error_reason: null },
      ])
      expect(await paths(client, true)).toEqual([
        { name: 'A', depth: 1, slug_path: 'a' },
        { name: 'C', depth: 1, slug_path: 'c' },
      ])
    }))

  test('moves a whole live subtree in the depth-first order when a reorder is published', () =>
    withPublisher(async (client) => {
      await begin(client)
      await create(client, topic('A'), 'a0')
      const b = await create(client, topic('B'), 'a1')
      await create(client, topic('B1', b.id))
      await publish(client)
      await client.query(`select app_public.move_collection_item($1, 'Zz')`, [
        b.id,
      ])
      expect(nameOrder(await paths(client, true))).toEqual(['A', 'B', 'B1'])
      await publish(client)
      expect(nameOrder(await paths(client, true))).toEqual(['B', 'B1', 'A'])
    }))

  test('takes a deleted subtree offline, or only its parent when only that deletion is published', () =>
    withPublisher(async (client) => {
      await begin(client)
      const { travel } = await chain(client)
      await publish(client)
      await deleteItem(client, travel.id)
      await publish(client, [travel.id])
      expect(await paths(client, true)).toEqual([
        { name: 'Islands', depth: 1, slug_path: null },
        { name: 'Beaches', depth: 2, slug_path: null },
      ])
      await publish(client)
      expect(await paths(client, true)).toEqual([])
    }))
})

describe('tree path races', () => {
  test('lets only one of two renames to the same sibling slug through', async () => {
    const [travel, a, b] = await committed(async (client) => {
      await begin(client)
      const root = await create(client, topic('Travel'))
      return [
        root.id,
        (await create(client, topic('A', root.id))).id,
        (await create(client, topic('B', root.id))).id,
      ]
    })
    try {
      const error = await race(
        (client) =>
          updateItem(client, a!, { ...topic('A', travel), slug: 'same' }),
        (client) =>
          updateItem(client, b!, { ...topic('B', travel), slug: 'same' }),
      )
      expect(error?.code).toBe('BL015')
    } finally {
      await dropItems([a!, b!, travel!])
    }
  })

  test('keeps the paths canonical when a reorder races a move of its parent', async () => {
    const [x, y, child] = await committed(async (client) => {
      await begin(client)
      const first = await create(client, topic('X'), 'a0')
      const second = await create(client, topic('Y'), 'a1')
      return [
        first.id,
        second.id,
        (await create(client, topic('Child', first.id))).id,
      ]
    })
    try {
      const error = await race(
        (client) => updateItem(client, child!, topic('Child', y)),
        (client) =>
          client.query(`select app_public.move_collection_item($1, 'Zz')`, [x]),
      )
      expect(error).toBeNull()
      await committed(expectCanonical)
    } finally {
      await dropItems([child!, x!, y!])
    }
  })

  test('applies two publishes in one tree one after the other', async () => {
    const [travel, islands, renamed, placed] = await committed(
      async (client) => {
        await begin(client)
        const root = await create(client, topic('Travel'))
        await publish(client)
        const child = await create(client, topic('Islands', root.id))
        await updateItem(client, root.id, { ...topic('Travel'), slug: 'trips' })
        return [
          root.id,
          child.id,
          await submit(client, [root.id]),
          await submit(client, [child.id]),
        ]
      },
    )
    try {
      const error = await race(
        (client) => apply(client, renamed!),
        (client) => apply(client, placed!),
      )
      expect(error).toBeNull()
      expect(await committed((client) => paths(client, true))).toEqual([
        { name: 'Travel', depth: 1, slug_path: 'trips' },
        { name: 'Islands', depth: 2, slug_path: 'trips/islands' },
      ])
    } finally {
      await dropItems([islands!, travel!])
    }
  })
})
