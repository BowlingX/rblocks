import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { addAssetFolder } from '../helpers/asset-tree.js'
import { becomeOwner, withUser } from '../helpers/pg-session.js'
import {
  becomePublisher,
  currentDraftId,
  submitAndApplyDraft,
  withPublisher,
} from '../helpers/publish.js'
import {
  addTreeFolder,
  addTreeNode,
  createDocumentWithContent,
  primeDefaultVariantCache,
} from '../helpers/tree.js'

async function updateNode(
  client: PoolClient,
  fn: 'update_tree_node' | 'update_symbol_node',
  id: string,
  name: string | null,
  slug: string | null,
  icon: string | null,
) {
  const { rows } = await client.query(
    `select * from app_public.${fn}($1, $2, $3, $4)`,
    [id, name, slug, icon],
  )
  return rows[0]!
}

async function duplicate(
  client: PoolClient,
  fn: 'duplicate_tree_node' | 'duplicate_symbol_node',
  id: string,
  orderIndex = 'a1',
) {
  const { rows } = await client.query(
    `select * from app_public.${fn}($1, $2)`,
    [id, orderIndex],
  )
  return rows[0]!
}

async function addSymbol(client: PoolClient, slug: string) {
  const documentId = await createDocumentWithContent(client, 'symbol')
  const { rows } = await client.query(
    `select * from app_public.add_symbol_node(null, $1, 'symbol', $2, 'a0', 'Header')`,
    [slug, documentId],
  )
  return rows[0]!
}

describe('homepage (empty slug)', () => {
  test('a root page with an empty slug resolves the root path', () =>
    withUser(async (client) => {
      const home = await addTreeNode(client, null, '')

      expect(home.slug_path).toBe('')
      const { rows } = await client.query(
        `select id from app_public.resolve_tree_path('/')`,
      )
      expect(rows[0]?.id).toBe(home.id)
    }))

  test('only one homepage exists', () =>
    withUser(async (client) => {
      await addTreeNode(client, null, '')
      await expect(addTreeNode(client, null, '')).rejects.toThrow(
        'duplicate key',
      )
    }))

  test('an empty slug below the root is rejected', () =>
    withUser(async (client) => {
      const folder = await addTreeFolder(client, null, 'Marketing')
      await expect(addTreeNode(client, folder.id, '')).rejects.toThrow(
        'document_tree_root_document',
      )
    }))

  test('pages cannot be added under the homepage', () =>
    withUser(async (client) => {
      const home = await addTreeNode(client, null, '')
      await expect(addTreeNode(client, home.id, 'about')).rejects.toThrow(
        'The homepage cannot contain other nodes',
      )
    }))

  test('pages cannot be moved under the homepage', () =>
    withUser(async (client) => {
      const home = await addTreeNode(client, null, '')
      const about = await addTreeNode(client, null, 'about', 'a1')
      await expect(
        client.query(`select app_public.move_tree_node($1, $2)`, [
          about.id,
          home.id,
        ]),
      ).rejects.toThrow('The homepage cannot contain other nodes')
    }))

  test('a page with children cannot become the homepage', () =>
    withUser(async (client) => {
      const parent = await addTreeNode(client, null, 'products')
      await addTreeNode(client, parent.id, 'widgets')
      await expect(
        client.query(`select app_public.rename_tree_node_slug($1, '')`, [
          parent.id,
        ]),
      ).rejects.toThrow('The homepage cannot contain other nodes')
    }))
})

describe('update_tree_node', () => {
  test('updates name, slug and icon together', () =>
    withUser(async (client) => {
      const node = await addTreeNode(client, null, 'about')

      const updated = await updateNode(
        client,
        'update_tree_node',
        node.id,
        'About us',
        'about-us',
        'globe',
      )

      expect(updated).toMatchObject({
        name: 'About us',
        slug: 'about-us',
        slug_path: 'about-us',
        icon: 'globe',
      })
    }))

  test('a slug conflict rolls back the name change', () =>
    withUser(async (client) => {
      await addTreeNode(client, null, 'taken')
      const node = await addTreeNode(client, null, 'free', 'a1')

      await client.query('savepoint conflict')
      await expect(
        updateNode(client, 'update_tree_node', node.id, 'New', 'taken', null),
      ).rejects.toThrow('duplicate key')
      await client.query('rollback to savepoint conflict')

      const { rows } = await client.query(
        `select name from app_public.document_tree where id = $1`,
        [node.id],
      )
      expect(rows[0]?.name).toBe('')
    }))

  test('a null name keeps the current one', () =>
    withUser(async (client) => {
      const node = await addTreeNode(client, null, 'about')
      await updateNode(client, 'update_tree_node', node.id, 'About', null, null)

      const updated = await updateNode(
        client,
        'update_tree_node',
        node.id,
        null,
        null,
        'globe',
      )

      expect(updated).toMatchObject({ name: 'About', icon: 'globe' })
    }))

  test('folders keep their null slug', () =>
    withUser(async (client) => {
      const folder = await addTreeFolder(client, null, 'Marketing')

      const updated = await updateNode(
        client,
        'update_tree_node',
        folder.id,
        'Campaigns',
        'ignored',
        'languages',
      )

      expect(updated).toMatchObject({
        name: 'Campaigns',
        slug: null,
        icon: 'languages',
      })
    }))

  test('an icon change is published to the live tree', () =>
    withPublisher(async (client) => {
      const node = await addTreeNode(client, null, 'about')
      await client.query(
        `select app_private.apply_tree_op(id)
         from app_private.list_pending_publish_ops($1)
         where operation <> 'publish_content'`,
        [await currentDraftId(client)],
      )

      await updateNode(client, 'update_tree_node', node.id, '', null, 'home')
      const { rows: ops } = await client.query(
        `select id from app_private.list_pending_publish_ops($1)
         where operation = 'update_metadata'`,
        [await currentDraftId(client)],
      )
      await client.query(`select app_private.apply_tree_op($1)`, [ops[0]!.id])

      const { rows } = await client.query(
        `select icon from app_public.published_tree where id = $1`,
        [node.id],
      )
      expect(rows[0]?.icon).toBe('home')
    }))
})

describe('duplicate', () => {
  test('copies a page with its baseline draft and refs next to the source', () =>
    withUser(async (client) => {
      const documentId = await createDocumentWithContent(client, 'content')
      const target = await createDocumentWithContent(client, 'target')
      await primeDefaultVariantCache(client, documentId, {
        content: { root: ['x'] },
        metadata: { title: 'About' },
        symbolRefs: [target],
      })
      const source = await addTreeNode(client, null, 'about', 'a0', documentId)
      await updateNode(
        client,
        'update_tree_node',
        source.id,
        'About',
        null,
        'globe',
      )

      const copy = await duplicate(client, 'duplicate_tree_node', source.id)

      expect(copy).toMatchObject({
        parent_id: null,
        slug: 'about-copy',
        name: 'About (copy)',
        icon: 'globe',
        order_index: 'a1',
      })
      expect(copy.document_id).not.toBe(documentId)
      const { rows } = await client.query(
        `select v.data::text as data, v.current_content, v.current_metadata,
                array(select r.document_id from app_public.document_variant_ref r where r.variant_id = v.id) as refs
         from app_public.document_variant v where v.id = $1`,
        [copy.document_id],
      )
      expect(rows[0]).toMatchObject({
        current_content: { root: ['x'] },
        current_metadata: { title: 'About' },
        refs: [target],
      })
    }))

  test('an icon copied on duplicate queues no extra metadata op', () =>
    withPublisher(async (client) => {
      const source = await addTreeNode(client, null, 'about')
      await updateNode(
        client,
        'update_tree_node',
        source.id,
        null,
        null,
        'globe',
      )

      const copy = await duplicate(client, 'duplicate_tree_node', source.id)

      const { rows } = await client.query(
        `select operation from app_public.publish_operation
         where publish_id = $1 and target_id = $2`,
        [await currentDraftId(client), copy.id],
      )
      expect(rows.map((row) => row.operation)).toEqual(['add'])
    }))

  test('derives the next free slug', () =>
    withUser(async (client) => {
      const source = await addTreeNode(client, null, 'about')
      await addTreeNode(client, null, 'about-copy', 'a1')

      const copy = await duplicate(
        client,
        'duplicate_tree_node',
        source.id,
        'a2',
      )

      expect(copy.slug).toBe('about-copy-2')
    }))

  test('the homepage copy gets a regular slug', () =>
    withUser(async (client) => {
      const home = await addTreeNode(client, null, '')

      const copy = await duplicate(client, 'duplicate_tree_node', home.id)

      expect(copy.slug).toBe('home-copy')
    }))

  test('folders cannot be duplicated', () =>
    withUser(async (client) => {
      const folder = await addTreeFolder(client, null, 'Marketing')
      await expect(
        duplicate(client, 'duplicate_tree_node', folder.id),
      ).rejects.toThrow('Only documents can be duplicated')
    }))

  test('duplicates a symbol', () =>
    withUser(async (client) => {
      const symbol = await addSymbol(client, 'header')
      await updateNode(
        client,
        'update_symbol_node',
        symbol.id,
        'Header',
        'header',
        'globe',
      )

      const copy = await duplicate(client, 'duplicate_symbol_node', symbol.id)

      expect(copy).toMatchObject({
        slug: 'header-copy',
        slug_path: 'header-copy',
        name: 'Header (copy)',
        icon: 'globe',
        node_type: 'symbol',
      })
    }))
})

describe('asset folder slugs', () => {
  test('a renamed folder takes a slug derived from its name, children follow', () =>
    withUser(async (client) => {
      const parent = await addAssetFolder(client, 'photos')
      const child = await addAssetFolder(client, 'summer', { parentId: parent })

      const { rows } = await client.query(
        `select * from app_public.rename_asset_node_name($1, 'Hölidays Café')`,
        [parent],
      )

      expect(rows[0]).toMatchObject({
        name: 'Hölidays Café',
        slug: 'holidays-cafe',
      })
      const { rows: children } = await client.query(
        `select slug_path from app_public.asset_tree where id = $1`,
        [child],
      )
      expect(children[0]?.slug_path).toBe('holidays-cafe/summer')
    }))

  test('a folder created without a slug derives one from its name', () =>
    withUser(async (client) => {
      const { rows } = await client.query(
        `select slug from app_public.add_asset_node(null, null, 'folder', null, 'a0', 'Über uns')`,
      )

      expect(rows[0]?.slug).toBe('uber-uns')
    }))
})

describe('publishing path reuse', () => {
  async function publishedPage(
    client: PoolClient,
    parentId: string | null,
    slug: string,
    orderIndex = 'a0',
  ) {
    const documentId = await createDocumentWithContent(client, slug)
    await primeDefaultVariantCache(client, documentId)
    return addTreeNode(client, parentId, slug, orderIndex, documentId)
  }

  async function livePaths(client: PoolClient) {
    const { rows } = await client.query<{ id: string; slug_path: string }>(
      `select id, slug_path from app_public.published_tree
       where slug_path is not null order by slug_path`,
    )
    return Object.fromEntries(rows.map((row) => [row.slug_path, row.id]))
  }

  test('two pages can swap their slugs in one publish', () =>
    withPublisher(async (client) => {
      const a = await publishedPage(client, null, 'a')
      const b = await publishedPage(client, null, 'b', 'a1')
      await submitAndApplyDraft(client)

      await updateNode(client, 'update_tree_node', a.id, null, 'tmp', null)
      await updateNode(client, 'update_tree_node', b.id, null, 'a', null)
      await updateNode(client, 'update_tree_node', a.id, null, 'b', null)
      await submitAndApplyDraft(client)

      expect(await livePaths(client)).toEqual({ a: b.id, b: a.id })
    }))

  test('a replaced homepage takes over / in one publish', () =>
    withPublisher(async (client) => {
      const old = await publishedPage(client, null, '')
      await submitAndApplyDraft(client)

      await client.query(`select app_public.delete_tree_node($1)`, [old.id])
      const next = await publishedPage(client, null, '', 'a1')
      await submitAndApplyDraft(client)

      expect(await livePaths(client)).toEqual({ '': next.id })
    }))

  test('a final collision fails only the op that causes it', () =>
    withPublisher(async (client) => {
      const a = await publishedPage(client, null, 'a')
      const b = await publishedPage(client, null, 'b', 'a1')
      await submitAndApplyDraft(client)
      await becomeOwner(client)
      await client.query(
        `update app_public.published_tree set slug = 'c', slug_path = 'c' where id = $1`,
        [a.id],
      )
      await becomePublisher(client)

      await updateNode(client, 'update_tree_node', b.id, null, 'c', null)
      const d = await publishedPage(client, null, 'd', 'a2')
      const { publishId } = await submitAndApplyDraft(client)

      const { rows } = await client.query<{
        target_id: string
        status: string
      }>(
        `select target_id, status from app_public.publish_operation
         where publish_id = $1 and operation in ('add', 'rename_slug')`,
        [publishId],
      )
      expect(
        Object.fromEntries(rows.map((row) => [row.target_id, row.status])),
      ).toEqual({
        [b.id]: 'failed',
        [d.id]: 'applied',
      })
    }))

  test('a page becomes the homepage while its children are deleted', () =>
    withPublisher(async (client) => {
      const landing = await publishedPage(client, null, 'landing')
      const child = await publishedPage(client, landing.id, 'about')
      const about = await publishedPage(client, null, 'about', 'a1')
      await submitAndApplyDraft(client)

      await client.query(`select app_public.delete_tree_node($1)`, [child.id])
      await updateNode(client, 'update_tree_node', landing.id, null, '', null)
      await submitAndApplyDraft(client)

      expect(await livePaths(client)).toEqual({
        '': landing.id,
        about: about.id,
      })
    }))
})

describe('trash paths', () => {
  test('a never-published nested page keeps its draft path', () =>
    withPublisher(async (client) => {
      const about = await addTreeNode(client, null, 'about')
      const team = await addTreeNode(client, about.id, 'team')
      await client.query(`select app_public.delete_tree_node($1)`, [team.id])

      const { rows } = await client.query(
        `select last_known_slug_path from app_public.orphaned_documents(null)
         where node_id = $1`,
        [team.id],
      )
      expect(rows[0]?.last_known_slug_path).toBe('about/team')
    }))
})
