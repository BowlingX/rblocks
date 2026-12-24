import type { PoolClient } from 'pg'

import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'

import { withAnonymous, withUser } from '../helpers/pg-session.js'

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

async function add(
  client: PoolClient,
  tree: Tree,
  { slug, name, parent }: { slug?: string; name: string; parent?: string },
) {
  const isPage = tree === 'document'
  const folder = slug === undefined || !isPage
  const documentId = folder ? null : randomUUID()
  if (documentId) {
    await client.query(
      `select app_public.create_document_with_content($1, '')`,
      [documentId],
    )
  }
  const { rows } = await client.query<{ id: string }>(
    isPage
      ? `select id from app_public.add_tree_node(
           $1, $2, p_name => $3, p_document_id => $4,
           p_node_type => case when $4::uuid is null then 'folder' else 'document' end::app_public.document_tree_node_type
         )`
      : `select id from app_public.add_${tree}_node(
           $1, $2, 'folder', p_name => $3, p_document_id => $4
         )`,
    [parent ?? null, slug ?? null, name, documentId],
  )
  return rows[0]!.id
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
    const products = await add(client, 'document', {
      slug: 'products',
      name: 'Products',
    })
    const folder = await add(client, 'document', { name: 'Archive' })
    const page = await add(client, 'document', {
      slug: 'old',
      name: 'Old',
      parent: folder,
    })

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

test.each(['symbol', 'template'] as const)(
  'counts folders in the path of a %s and names what holds it',
  (tree) =>
    withUser(async (client) => {
      const parent = await add(client, tree, { slug: 'nav', name: 'Nav' })
      const holder = await add(client, tree, {
        slug: 'main',
        name: 'Main',
        parent,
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
    const parent = await add(client, 'document', { slug: 'a', name: 'A' })
    const node = await add(client, 'document', { slug: 'b', name: 'B', parent })
    const other = await add(client, 'document', {
      slug: 'c',
      name: 'C',
      parent,
    })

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
    const parent = await add(client, 'document', { slug: 'a', name: 'A' })
    await add(client, 'document', { slug: 'b', name: 'B', parent })

    expect(await check(client, 'document', '')).toEqual(free(''))
    expect(await check(client, 'document', '', { parent })).toEqual(
      refused('HOMEPAGE_NESTING'),
    )
    expect(await check(client, 'document', '', { node: parent })).toEqual(
      refused('HOMEPAGE_NESTING'),
    )

    const home = await add(client, 'document', { slug: '', name: 'Home' })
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
