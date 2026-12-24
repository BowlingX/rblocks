import type { PoolClient } from 'pg'

import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'

import { withAnonymous, withUser } from '../helpers/pg-session.js'
import { makePage, makeSymbol, makeTemplate } from '../helpers/restore.js'
import { addTreeFolder, addTypedTreeFolder } from '../helpers/tree.js'

type Tree = 'document' | 'symbol' | 'template' | 'asset'

interface Placement {
  parent?: string | null
  node?: string
}

async function check(
  client: PoolClient,
  tree: Tree,
  slug: string,
  { parent = null, node }: Placement = {},
) {
  const { rows } = await client.query<{
    slug_path: string | null
    problem: string | null
    holder_id: string | null
    holder_name: string | null
  }>(
    `select slug_path, problem, holder_id, holder_name
     from app_public.check_tree_slug($1, $2, $3, $4)`,
    [tree, slug, parent, node ?? null],
  )
  return rows[0]!
}

const free = (slug_path: string) => ({
  slug_path,
  problem: null,
  holder_id: null,
  holder_name: null,
})

const refused = (problem: string, slug_path: string | null = null) => ({
  slug_path,
  problem,
  holder_id: null,
  holder_name: null,
})

test('answers the path a page gets, through folders that add nothing to it', () =>
  withUser(async (client) => {
    const { nodeId: products } = await makePage(client, 'products')
    const { id: folder } = await addTreeFolder(client, null, 'Archive')
    const { nodeId: page } = await makePage(client, 'old', 'Old', folder)

    expect(await check(client, 'document', 'about')).toEqual(free('about'))
    expect(
      await check(client, 'document', 'hats', { parent: products }),
    ).toEqual(free('products/hats'))
    expect(await check(client, 'document', 'hats', { parent: folder })).toEqual(
      free('hats'),
    )
    expect(await check(client, 'document', 'old')).toEqual({
      slug_path: 'old',
      problem: 'SLUG_CONFLICT',
      holder_id: page,
      holder_name: 'Old',
    })
  }))

test.each([
  { tree: 'symbol', addNode: 'add_symbol_node', make: makeSymbol },
  { tree: 'template', addNode: 'add_template_node', make: makeTemplate },
] as const)(
  'counts folders in the path of a $tree and names what holds it',
  ({ tree, addNode, make }) =>
    withUser(async (client) => {
      const parent = await addTypedTreeFolder(client, addNode, 'nav')
      const { nodeId: holder } = await make(client, 'main', {
        name: 'Main',
        parentId: parent,
      })

      expect(await check(client, tree, 'footer', { parent })).toEqual(
        free('nav/footer'),
      )
      expect(await check(client, tree, 'main', { parent })).toEqual({
        slug_path: 'nav/main',
        problem: 'SLUG_CONFLICT',
        holder_id: holder,
        holder_name: 'Main',
      })
      expect(await check(client, tree, '')).toEqual(refused('INVALID_SLUG', ''))
    }),
)

test('leaves a renamed node out and takes its own parent', () =>
  withUser(async (client) => {
    const { nodeId: parent } = await makePage(client, 'a')
    const { nodeId: node } = await makePage(client, 'b', 'B', parent)
    const { nodeId: other } = await makePage(client, 'c', 'C', parent)

    expect(await check(client, 'document', 'b', { node })).toEqual(free('a/b'))
    expect(await check(client, 'document', 'c', { node })).toMatchObject({
      slug_path: 'a/c',
      holder_id: other,
    })
    expect(
      await check(client, 'document', 'b', { node: randomUUID() }),
    ).toEqual({ ...free('a/b'), slug_path: null })
  }))

test('allows one homepage, at the root and without pages below it', () =>
  withUser(async (client) => {
    const { nodeId: parent } = await makePage(client, 'a')
    await makePage(client, 'b', 'B', parent)

    expect(await check(client, 'document', '')).toEqual(free(''))
    expect(await check(client, 'document', '', { parent })).toEqual(
      refused('HOMEPAGE_NESTING'),
    )
    expect(await check(client, 'document', '', { node: parent })).toEqual(
      refused('HOMEPAGE_NESTING'),
    )

    const { nodeId: home } = await makePage(client, '', 'Home')
    expect(await check(client, 'document', '')).toEqual({
      slug_path: '',
      problem: 'HOMEPAGE_TAKEN',
      holder_id: home,
      holder_name: 'Home',
    })
    expect(await check(client, 'document', 'x', { parent: home })).toEqual(
      refused('HOMEPAGE_NESTING'),
    )
    expect(await check(client, 'document', '', { node: home })).toEqual(
      free(''),
    )
  }))

test('refuses a malformed slug and a parent that is gone', () =>
  withUser(async (client) => {
    expect(await check(client, 'document', 'Über uns')).toEqual(
      refused('INVALID_SLUG', 'Über uns'),
    )
    expect(
      await check(client, 'symbol', 'x', { parent: randomUUID() }),
    ).toEqual(refused('TREE_PARENT_MISSING'))
  }))

test('is closed to visitors', () =>
  withAnonymous(async (client) => {
    await expect(check(client, 'document', 'about')).rejects.toThrow(
      /permission denied/iu,
    )
  }))
