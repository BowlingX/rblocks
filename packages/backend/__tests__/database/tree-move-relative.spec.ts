import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import { addAssetFolder } from '../helpers/asset-tree.js'
import { observeNotifications } from '../helpers/notifications.js'
import { openOwnerClient, withUser } from '../helpers/pg-session.js'
import { becomePublisher } from '../helpers/publish.js'
import {
  addTreeFolder,
  addTreeNode,
  addTypedTreeFolder,
} from '../helpers/tree.js'
import {
  runAuthenticatedGraphQLQuery,
  setup,
  signedInUser,
} from '../helpers/utils.js'

setup()

const AddFolderMutation = graphql(`
  mutation RelativeMoveAddFolder($name: String!) {
    addTreeNode(input: { pName: $name, pNodeType: folder }) {
      result {
        rowId
        orderIndex
      }
    }
  }
`)

const MoveRelativeMutation = graphql(`
  mutation RelativeMoveTreeNode(
    $nodeId: UUID!
    $targetId: UUID
    $position: TreePosition!
  ) {
    moveTreeNodeRelative(
      input: { pNodeId: $nodeId, pTargetId: $targetId, pPosition: $position }
    ) {
      result {
        rowId
        parentId
        orderIndex
      }
    }
  }
`)

type Position = 'before' | 'after' | 'inside'

const TREES = {
  page: 'move_tree_node_relative',
  symbol: 'move_symbol_node_relative',
  asset: 'move_asset_node_relative',
} as const

async function moveRelative(
  client: PoolClient,
  nodeId: string,
  targetId: string | null,
  position: Position,
  tree: keyof typeof TREES = 'page',
) {
  const { rows } = await client.query<{ parent_id: string | null }>(
    `select parent_id from app_public.${TREES[tree]}($1, $2, $3)`,
    [nodeId, targetId, position],
  )
  return rows[0]!
}

async function childSlugs(
  client: PoolClient,
  parentId: string | null,
  table = 'document_tree',
) {
  const { rows } = await client.query<{ slug: string | null }>(
    `select slug from app_public.${table}
      where parent_id is not distinct from $1
      order by order_index collate "C"`,
    [parentId],
  )
  return rows.map((row) => row.slug)
}

async function topLevelPageSlugs(client: PoolClient) {
  return (await childSlugs(client, null)).filter((slug) => slug !== null)
}

async function rootPages(client: PoolClient) {
  const first = await addTreeNode(client, null, 'first')
  const second = await addTreeNode(client, null, 'second')
  const third = await addTreeNode(client, null, 'third')
  const folder = await addTreeFolder(client, null, 'Folder')
  const mover = await addTreeNode(client, folder.id, 'mover')
  return { first, second, third, folder, mover }
}

describe('moving a page relative to another node', () => {
  test.each([
    [
      'before the first page',
      'first',
      'before',
      ['mover', 'first', 'second', 'third'],
    ],
    [
      'after the first page',
      'first',
      'after',
      ['first', 'mover', 'second', 'third'],
    ],
    [
      'before the last page',
      'third',
      'before',
      ['first', 'second', 'mover', 'third'],
    ],
    [
      'after the last page',
      'third',
      'after',
      ['first', 'second', 'third', 'mover'],
    ],
  ] as const)('places it %s', (_, target, position, order) =>
    withUser(async (client) => {
      const pages = await rootPages(client)
      const moved = await moveRelative(
        client,
        pages.mover.id,
        pages[target].id,
        position,
      )

      expect(moved.parent_id).toBeNull()
      expect(await topLevelPageSlugs(client)).toEqual(order)
      expect(await childSlugs(client, pages.folder.id)).toEqual([])
    }),
  )

  test('appends it inside a node, or at the end of the top level for no target', () =>
    withUser(async (client) => {
      const pages = await rootPages(client)
      await moveRelative(client, pages.first.id, pages.folder.id, 'inside')
      expect(await childSlugs(client, pages.folder.id)).toEqual([
        'mover',
        'first',
      ])

      await moveRelative(client, pages.mover.id, null, 'inside')
      expect(await topLevelPageSlugs(client)).toEqual([
        'second',
        'third',
        'mover',
      ])
    }))

  test('reorders it among its own siblings', () =>
    withUser(async (client) => {
      const pages = await rootPages(client)
      await moveRelative(client, pages.third.id, pages.first.id, 'before')
      await moveRelative(client, pages.first.id, pages.first.id, 'after')
      expect(await topLevelPageSlugs(client)).toEqual([
        'third',
        'first',
        'second',
      ])
    }))

  test('updates the slug paths of the moved subtree', () =>
    withUser(async (client) => {
      const parent = await addTreeNode(client, null, 'parent')
      const child = await addTreeNode(client, parent.id, 'child')
      const target = await addTreeNode(client, null, 'target')
      const grandchild = await addTreeNode(client, child.id, 'grandchild')

      await moveRelative(client, child.id, target.id, 'inside')

      const { rows } = await client.query<{ slug_path: string }>(
        `select slug_path from app_public.document_tree where id = $1`,
        [grandchild.id],
      )
      expect(rows[0]!.slug_path).toBe('target/child/grandchild')
    }))

  test.each([
    ['a missing sibling', 'before', true],
    ['no sibling', 'after', false],
    ['a missing parent', 'inside', true],
  ] as const)('refuses %s as the target', (_, position, named) =>
    withUser(async (client) => {
      const pages = await rootPages(client)
      await expect(
        moveRelative(
          client,
          pages.mover.id,
          named ? crypto.randomUUID() : null,
          position,
        ),
      ).rejects.toMatchObject({ code: 'BL026' })
    }),
  )

  test('refuses to move a node into its own subtree', () =>
    withUser(async (client) => {
      const pages = await rootPages(client)
      await expect(
        moveRelative(client, pages.folder.id, pages.folder.id, 'inside'),
      ).rejects.toThrow('own subtree')
    }))

  test('needs content write access', () =>
    withUser(async (client) => {
      const pages = await rootPages(client)
      await client.query(
        `select set_config('jwt.claims.permissions', 'content_read', true)`,
      )
      await expect(
        moveRelative(client, pages.mover.id, pages.first.id, 'before'),
      ).rejects.toMatchObject({ code: '42501' })
    }))
})

describe('the homepage', () => {
  test('cannot take a page inside it (BL010)', () =>
    withUser(async (client) => {
      const homepage = await addTreeNode(client, null, '')
      const page = await addTreeNode(client, null, 'page')
      await expect(
        moveRelative(client, page.id, homepage.id, 'inside'),
      ).rejects.toMatchObject({ code: 'BL010' })
    }))

  test('cannot move into a folder', () =>
    withUser(async (client) => {
      const homepage = await addTreeNode(client, null, '')
      const folder = await addTreeFolder(client, null, 'Folder')
      await expect(
        moveRelative(client, homepage.id, folder.id, 'inside'),
      ).rejects.toMatchObject({
        code: '23514',
        constraint: 'document_tree_root_document',
      })
    }))

  test('stays the homepage when reordered among the top-level pages, without tripping BL025', () =>
    withUser(async (client) => {
      const first = await addTreeNode(client, null, 'first')
      const homepage = await addTreeNode(client, null, '')
      await moveRelative(client, homepage.id, first.id, 'before')
      expect(await childSlugs(client, null)).toEqual(['', 'first'])
    }))
})

describe('the other trees', () => {
  test('moves a symbol before the first one', () =>
    withUser(async (client) => {
      const first = await addTypedTreeFolder(client, 'add_symbol_node', 'one')
      await addTypedTreeFolder(client, 'add_symbol_node', 'two')
      const last = await addTypedTreeFolder(client, 'add_symbol_node', 'three')

      await moveRelative(client, last, first, 'before', 'symbol')

      expect(await childSlugs(client, null, 'symbol_tree')).toEqual([
        'three',
        'one',
        'two',
      ])
    }))

  test('moves an asset folder into another', () =>
    withUser(async (client) => {
      const target = await addAssetFolder(client, 'target')
      const moved = await addAssetFolder(client, 'moved', { orderIndex: 'a1' })

      const result = await moveRelative(
        client,
        moved,
        target,
        'inside',
        'asset',
      )

      expect(result.parent_id).toBe(target)
    }))
})

describe('the subscription topic', () => {
  test('announces a branch moved relative to a node once', async () => {
    const ids: string[] = []
    let movedId = ''
    const events = await observeNotifications(
      ['document_tree:all'],
      async (client) => {
        await becomePublisher(client)
        const first = await addTreeFolder(client, null, 'Relative First')
        const moved = await addTreeFolder(client, null, 'Relative Moved')
        const child = await addTreeFolder(client, moved.id, 'Relative Child')
        ids.push(first.id, moved.id, child.id)
        movedId = moved.id
        await moveRelative(client, moved.id, first.id, 'before')
      },
      4,
    )
    const updates = events
      .filter((e) => e.channel === 'document_tree:all')
      .filter((e) => e.payload.event !== 'create')
    expect(updates.map((e) => e.payload)).toEqual([
      { event: 'subtree', id: movedId },
    ])

    await using cleanup = await openOwnerClient()
    await cleanup.client.query(
      `delete from app_public.document_tree where id = any($1)`,
      [ids],
    )
  })
})

describe('the GraphQL mutation', () => {
  test('moves a page tree node before the first one', async () => {
    const { headers } = await signedInUser('relative-move')
    const addFolder = async (name: string) => {
      const { data } = await runAuthenticatedGraphQLQuery(
        AddFolderMutation,
        headers,
        { name },
      )
      return data!.addTreeNode!.result!
    }
    const first = await addFolder('GraphQL First')
    const moved = await addFolder('GraphQL Moved')

    const { data, errors } = await runAuthenticatedGraphQLQuery(
      MoveRelativeMutation,
      headers,
      { nodeId: moved.rowId, targetId: first.rowId, position: 'before' },
    )

    expect(errors).toBeUndefined()
    const result = data!.moveTreeNodeRelative!.result!
    expect(result.parentId).toBeNull()
    expect(result.orderIndex < first.orderIndex).toBe(true)
  })
})
