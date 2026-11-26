import type { PoolClient } from 'pg'

import { itemReference, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'
import { describe, expect, test } from 'vitest'
import * as z from 'zod'

import { graphql } from '#gql/gql.js'

import {
  itemCreator,
  withSyncedCollections,
} from '../helpers/collection-api.js'
import {
  begin,
  create,
  expectCanonical,
  paths,
  publish,
  topic,
} from '../helpers/collection-trees.js'
import {
  createItem,
  deleteItem,
  rejectionOf,
  submissions,
} from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import { observeNotifications } from '../helpers/notifications.js'
import { withOwner } from '../helpers/pg-session.js'
import { becomePublisher, withPublisher } from '../helpers/publish.js'
import { committed, dropCollection, dropItems } from '../helpers/races.js'
import {
  runAuthenticatedGraphQLQuery,
  setup,
  signedInUser,
} from '../helpers/utils.js'

setup()

const MoveRelativeMutation = graphql(`
  mutation MoveCollectionItemRelative(
    $id: UUID!
    $targetId: UUID
    $position: TreePosition!
    $revision: Int
  ) {
    moveCollectionItemRelative(
      input: {
        pId: $id
        pTargetId: $targetId
        pPosition: $position
        pRevision: $revision
      }
    ) {
      result {
        rowId
        revision
        createdByUser {
          rowId
        }
        updatedByUser {
          rowId
        }
      }
    }
  }
`)

const folders = defineCollection({
  name: 'move-folders',
  titleField: 'name',
  parentField: 'parent',
  fields: z.object({
    name: field.string(),
    parent: reference('move-folders', { index: true }),
  }),
})

const steps = defineCollection({
  name: 'move-steps',
  titleField: 'name',
  sortable: true,
  fields: z.object({ name: field.string() }),
})

type Position = 'before' | 'after' | 'inside'

interface Moved {
  id: string
  revision: number
  order_index: string | null
  data: Record<string, unknown>
}

async function move(
  client: PoolClient,
  id: string,
  targetId: string | null,
  position: Position,
  revision: number | null = null,
) {
  const { rows } = await client.query<Moved>(
    'select * from app_public.move_collection_item_relative($1, $2, $3, $4)',
    [id, targetId, position, revision],
  )
  return rows[0]!
}

async function topicTree(client: PoolClient) {
  await begin(client)
  const alpha = await create(client, topic('Alpha'))
  const beta = await create(client, topic('Beta'))
  const gamma = await create(client, topic('Gamma'))
  const folder = await create(client, topic('Folder'))
  const mover = await create(client, topic('Mover', folder.id))
  return { alpha, beta, gamma, folder, mover }
}

type Tree = Awaited<ReturnType<typeof topicTree>>

const outline = async (client: PoolClient) =>
  (await paths(client)).map((row) => row.slug_path)

async function chain(
  client: PoolClient,
  levels: number,
  parent: string | null = null,
): Promise<string> {
  const item = await create(client, topic(`L${levels}`, parent))
  return levels === 1 ? item.id : chain(client, levels - 1, item.id)
}

const folder = (name: string, parent: string | null = null) => ({
  name,
  parent: parent ? itemReference('move-folders', parent) : null,
})

async function stepOrder(client: PoolClient) {
  const { rows } = await client.query<{ name: string }>(
    `select data ->> 'name' as name from app_public.collection_item
     where collection_id = (select id from app_public.collection where name = 'move-steps')
     order by order_index collate "C"`,
  )
  return rows.map((row) => row.name)
}

async function threeSteps(client: PoolClient) {
  await syncIndexSpec(client, { collections: [steps] })
  const one = await createItem(client, 'move-steps', { name: 'One' })
  const two = await createItem(client, 'move-steps', { name: 'Two' })
  const three = await createItem(client, 'move-steps', { name: 'Three' })
  return { one, two, three }
}

describe('moving an item of a sortable tree', () => {
  test.each([
    [
      'before the first item',
      'alpha',
      'before',
      ['mover', 'alpha', 'beta', 'gamma', 'folder'],
    ],
    [
      'after the first item',
      'alpha',
      'after',
      ['alpha', 'mover', 'beta', 'gamma', 'folder'],
    ],
    [
      'before the last item',
      'folder',
      'before',
      ['alpha', 'beta', 'gamma', 'mover', 'folder'],
    ],
    [
      'after the last item',
      'folder',
      'after',
      ['alpha', 'beta', 'gamma', 'folder', 'mover'],
    ],
  ] as const)(
    'places it %s, below the parent of that item',
    (_, target, position, order) =>
      withPublisher(async (client) => {
        const tree = await topicTree(client)
        const moved = await move(
          client,
          tree.mover.id,
          tree[target].id,
          position,
          tree.mover.revision,
        )

        expect(moved.data['parent']).toBeNull()
        expect(moved.revision).toBe(tree.mover.revision + 1)
        expect(await outline(client)).toEqual(order)
        await expectCanonical(client)
      }),
  )

  test('appends it inside an item as its last child, or at the end of the top level without a target', () =>
    withPublisher(async (client) => {
      const tree = await topicTree(client)
      const inside = await move(client, tree.alpha.id, tree.folder.id, 'inside')
      expect(inside.data['parent']).toEqual(
        itemReference('path-topics', tree.folder.id),
      )
      expect(await outline(client)).toEqual([
        'beta',
        'gamma',
        'folder',
        'folder/mover',
        'folder/alpha',
      ])

      await move(client, tree.mover.id, null, 'inside')
      expect(await outline(client)).toEqual([
        'beta',
        'gamma',
        'folder',
        'folder/alpha',
        'mover',
      ])
      await expectCanonical(client)
    }))

  test('reorders it among its siblings at the same revision', () =>
    withPublisher(async (client) => {
      const tree = await topicTree(client)
      const moved = await move(
        client,
        tree.gamma.id,
        tree.alpha.id,
        'before',
        tree.gamma.revision,
      )

      expect(moved.revision).toBe(tree.gamma.revision)
      expect(await outline(client)).toEqual([
        'gamma',
        'alpha',
        'beta',
        'folder',
        'folder/mover',
      ])
    }))

  test('takes the items below it along', () =>
    withPublisher(async (client) => {
      const tree = await topicTree(client)
      await move(client, tree.folder.id, tree.alpha.id, 'inside')

      expect(await outline(client)).toEqual([
        'alpha',
        'alpha/folder',
        'alpha/folder/mover',
        'beta',
        'gamma',
      ])
    }))

  test.each([
    ['inside itself', (tree: Tree) => tree.folder.id, 'inside', 'self'],
    ['next to its own child', (tree: Tree) => tree.mover.id, 'before', 'self'],
    ['inside its own child', (tree: Tree) => tree.mover.id, 'inside', 'cycle'],
  ] as const)('refuses to place it %s', (_, targetOf, position, reason) =>
    withPublisher(async (client) => {
      const tree = await topicTree(client)
      const error = await rejectionOf(
        move(client, tree.folder.id, targetOf(tree), position),
      )

      expect(error.code).toBe('BL017')
      expect(JSON.parse(error.detail)).toMatchObject({ reason })
    }),
  )

  test('refuses to place it deeper than 64 levels', () =>
    withPublisher(async (client) => {
      await begin(client)
      const deepest = await chain(client, 64)
      const item = await create(client, topic('Deep'))
      const error = await rejectionOf(move(client, item.id, deepest, 'inside'))

      expect(error.code).toBe('BL017')
      expect(JSON.parse(error.detail)).toMatchObject({ reason: 'depth' })
    }))

  test.each([
    ['a missing sibling', 'before', true, 'BL023'],
    ['no sibling', 'after', false, 'BL023'],
    ['a missing parent', 'inside', true, 'BL017'],
  ] as const)('refuses %s as the target', (_, position, named, code) =>
    withPublisher(async (client) => {
      const tree = await topicTree(client)
      const error = await rejectionOf(
        move(
          client,
          tree.mover.id,
          named ? crypto.randomUUID() : null,
          position,
        ),
      )

      expect(error.code).toBe(code)
    }),
  )

  test('refuses a deleted sibling as the target', () =>
    withPublisher(async (client) => {
      const tree = await topicTree(client)
      await deleteItem(client, tree.beta.id)
      const error = await rejectionOf(
        move(client, tree.mover.id, tree.beta.id, 'before'),
      )

      expect(error.code).toBe('BL023')
    }))

  test('refuses a stale revision with the current one', () =>
    withPublisher(async (client) => {
      const tree = await topicTree(client)
      const error = await rejectionOf(
        move(
          client,
          tree.mover.id,
          tree.alpha.id,
          'before',
          tree.mover.revision + 1,
        ),
      )

      expect(error.code).toBe('BL011')
      expect(JSON.parse(error.detail)).toEqual({
        revision: tree.mover.revision,
      })
    }))

  test('refuses a deleted item', () =>
    withPublisher(async (client) => {
      const tree = await topicTree(client)
      await deleteItem(client, tree.gamma.id)
      const error = await rejectionOf(
        move(client, tree.gamma.id, tree.alpha.id, 'before'),
      )

      expect(error.code).toBe('BL022')
    }))

  test('needs content write access', () =>
    withPublisher(async (client) => {
      const tree = await topicTree(client)
      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read', true)`,
      )
      const error = await rejectionOf(
        move(client, tree.mover.id, tree.alpha.id, 'before'),
      )

      expect(error.code).toBe('42501')
    }))
})

describe('moving an item of a tree that keeps no manual order', () => {
  test('gives it a new parent or the top level', () =>
    withPublisher(async (client) => {
      await syncIndexSpec(client, { collections: [folders] })
      const docs = await createItem(client, 'move-folders', folder('Docs'))
      const guides = await createItem(client, 'move-folders', folder('Guides'))

      const inside = await move(
        client,
        guides.id,
        docs.id,
        'inside',
        guides.revision,
      )
      expect(inside.data['parent']).toEqual(
        itemReference('move-folders', docs.id),
      )
      expect(inside.order_index).toBeNull()

      const root = await move(client, guides.id, null, 'inside')
      expect(root.data['parent']).toBeNull()
      const again = await move(client, guides.id, null, 'inside')
      expect(again.revision).toBe(root.revision)
    }))

  test.each(['before', 'after'] as const)(
    'refuses a place %s a sibling',
    (position) =>
      withPublisher(async (client) => {
        await syncIndexSpec(client, { collections: [folders] })
        const docs = await createItem(client, 'move-folders', folder('Docs'))
        const guides = await createItem(
          client,
          'move-folders',
          folder('Guides'),
        )
        const error = await rejectionOf(
          move(client, guides.id, docs.id, position),
        )

        expect(error.code).toBe('BL013')
      }),
  )
})

describe('moving an item of a flat collection', () => {
  test('places it next to an item or at the end of a sortable one', () =>
    withPublisher(async (client) => {
      const { one, three } = await threeSteps(client)
      await move(client, three.id, one.id, 'before')
      await move(client, one.id, null, 'inside')

      expect(await stepOrder(client)).toEqual(['Three', 'Two', 'One'])
    }))

  test('refuses another item as the parent in a sortable one', () =>
    withPublisher(async (client) => {
      const { one, two } = await threeSteps(client)
      const error = await rejectionOf(move(client, two.id, one.id, 'inside'))

      expect(error.code).toBe('BL013')
    }))

  test('refuses moves in one that keeps no manual order', () =>
    withPublisher(async (client) => {
      await syncIndexSpec(client, { collections: [submissions] })
      const item = await createItem(client, 'submissions', {
        email: 'a@example.com',
        message: 'Hi',
        form: 'contact',
      })
      const error = await rejectionOf(move(client, item.id, null, 'inside'))

      expect(error.code).toBe('BL013')
    }))
})

describe('the follow-ups of a move', () => {
  test('queue a publish of the moved item in a publishable collection', () =>
    withPublisher(async (client) => {
      const tree = await topicTree(client)
      await publish(client)
      await move(client, tree.mover.id, tree.alpha.id, 'before')

      const { rows } = await client.query(
        `select status, app_public.collection_item_pending_operation(i) as pending
         from app_public.collection_item i where id = $1`,
        [tree.mover.id],
      )
      expect(rows).toEqual([{ status: 'changed', pending: 'publish_content' }])
    }))

  test('record the move in the audit log', () =>
    withPublisher(async (client) => {
      const tree = await topicTree(client)
      await move(client, tree.mover.id, tree.alpha.id, 'after')

      const { rows } = await withOwner(client, () =>
        client.query<{ action: string }>(
          `select action from app_public.audit_log
           where entity_type = 'collection_item' and entity_id = $1 order by id`,
          [tree.mover.id],
        ),
      )
      expect(rows.map((row) => row.action)).toEqual([
        'COLLECTION_ITEM_CREATED',
        'COLLECTION_ITEM_MOVED',
      ])
    }))

  test('announce the moved item', async () => {
    const { one, two, three } = await committed(threeSteps)
    try {
      const events = await observeNotifications(
        ['collection:changed'],
        async (client) => {
          await becomePublisher(client)
          await move(client, two.id, one.id, 'before')
        },
        1,
      )

      expect(events.map((event) => event.payload)).toEqual([
        { event: 'changed', id: one.collection_id, items: [two.id] },
      ])
    } finally {
      await dropItems([one.id, two.id, three.id])
      await dropCollection('move-steps')
    }
  })
})

describe('the GraphQL mutation', () => {
  test('moves an item before another and names who created and moved it', async () => {
    const { userId, headers } = await signedInUser('relative-item-move')
    await withSyncedCollections([steps], async () => {
      const createStep = itemCreator(headers)
      const first = await createStep('move-steps', { name: 'First' })
      const moved = await createStep('move-steps', { name: 'Moved' })
      try {
        const { data, errors } = await runAuthenticatedGraphQLQuery(
          MoveRelativeMutation,
          headers,
          { id: moved, targetId: first, position: 'before', revision: 1 },
        )

        expect(errors).toBeUndefined()
        const result = data!.moveCollectionItemRelative!.result!
        expect(result).toMatchObject({
          rowId: moved,
          revision: 1,
          createdByUser: { rowId: userId },
          updatedByUser: { rowId: userId },
        })
      } finally {
        await dropItems([first, moved])
      }
    })
  })
})
