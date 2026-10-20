import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { config } from '#config.js'

import {
  becomeOwner,
  becomeUser,
  openOwnerClient,
  withRootDb,
  withUser,
} from '../helpers/pg-session.js'
import { committed, race } from '../helpers/races.js'
import {
  addTypedTreeFolder,
  createDocumentWithContent,
} from '../helpers/tree.js'
import { defineTypedTreeSuite } from '../helpers/typed-tree-suite.js'

describe('symbol_tree', () => {
  defineTypedTreeSuite({
    entity: 'symbol',
    entityPluralTitle: 'Symbols',
    treeTable: 'symbol_tree',
    addNodeFn: 'add_symbol_node',
    moveNodeFn: 'move_symbol_node',
    resolvePathFn: 'resolve_symbol_path',
    documentCheckConstraint: 'symbol_tree_document_check',
  })

  test('rejects a second symbol node for the same document, as the published tree would', () =>
    withUser(async (client) => {
      const documentId = await createDocumentWithContent(client)
      const add = (slug: string) =>
        client.query(
          `select * from app_public.add_symbol_node(null, $1, 'symbol', $2)`,
          [slug, documentId],
        )

      await add('first')
      await expect(add('second')).rejects.toMatchObject({ code: '23505' })
    }))

  test('content_read_published reads published-mirrored symbol nodes, not unpublished drafts', () =>
    withRootDb(async (client) => {
      await becomeOwner(client)
      const {
        rows: [doc],
      } = await client.query<{ id: string }>(
        `insert into app_public.document (id) values (uuidv7()) returning id`,
      )
      const documentId = doc!.id
      const {
        rows: [node],
      } = await client.query<{ id: string }>(
        `insert into app_public.symbol_tree (id, document_id, path, slug, slug_path, node_type)
         values (uuidv7(), $1, replace(uuidv7()::text, '-', '_')::ltree, 'sec-draft', 'sec-draft', 'symbol')
         returning id`,
        [documentId],
      )
      const visibleToReadPublished = async () => {
        await client.query(
          `select set_config('role', $1::text, true),
                  set_config('jwt.claims.user_id', 'svc', true),
                  set_config('jwt.claims.permissions', 'content_read_published', true)`,
          [config.DB_ROLE_USER],
        )
        const { rows } = await client.query<{ n: number }>(
          `select count(*)::int as n from app_public.symbol_tree where id = $1`,
          [node!.id],
        )
        return rows[0]!.n
      }

      expect(await visibleToReadPublished()).toBe(0)

      await becomeOwner(client)
      await client.query(
        `insert into app_public.published_symbol_tree (id, document_id, slug, slug_path, node_type)
         values ($1, $2, 'sec-draft', 'sec-draft', 'symbol')`,
        [node!.id, documentId],
      )
      expect(await visibleToReadPublished()).toBe(1)
    }))

  describe('create_symbol_with_document', () => {
    test('creates document + baseline variant + symbol_tree row atomically', () =>
      withRootDb(async (client) => {
        await becomeUser(client, 'sym-user', 'sym@test.com', 'User', 'user')

        const {
          rows: [seed],
        } = await client.query<{ id: string }>(`select uuidv7() as id`)
        const symbolId = seed!.id

        const {
          rows: [node],
        } = await client.query(
          `select * from app_public.create_symbol_with_document(
             $1::uuid, $2::bytea, $3::text, $4::text, null
           )`,
          [symbolId, Buffer.from('symbol-data'), 'My Symbol', 'my-symbol'],
        )

        expect(node.document_id).toBe(symbolId)
        expect(node.node_type).toBe('symbol')
        expect(node.slug).toBe('my-symbol')

        const {
          rows: [doc],
        } = await client.query(
          `select id from app_public.document where id = $1`,
          [symbolId],
        )
        expect(doc?.id).toBe(symbolId)

        const {
          rows: [variant],
        } = await client.query(
          `select document_id, order_index from app_public.document_variant
           where id = app_private.baseline_variant_id($1)`,
          [symbolId],
        )
        expect(variant?.document_id).toBe(symbolId)
        expect(variant?.order_index).toBe('a0')
      }))
  })

  test('appends after the last sibling without an order index', () =>
    withUser(async (client) => {
      const parent = await addTypedTreeFolder(
        client,
        'add_symbol_node',
        'appends',
      )
      for (const slug of ['first', 'second']) {
        await addTypedTreeFolder(client, 'add_symbol_node', slug, parent)
      }
      const { rows } = await client.query<{ order_index: string }>(
        'select order_index from app_public.symbol_tree where parent_id = $1 order by order_index',
        [parent],
      )
      expect(rows.map((row) => row.order_index)).toEqual(['a0', 'a1'])
    }))

  test('refuses to move a node below a parent that does not exist', () =>
    withUser(async (client) => {
      const folder = await addTypedTreeFolder(
        client,
        'add_symbol_node',
        'stays',
      )
      await expect(
        client.query('select app_public.move_symbol_node($1, $2)', [
          folder,
          crypto.randomUUID(),
        ]),
      ).rejects.toMatchObject({ code: 'BL026' })
    }))

  test('gives concurrent appends to one parent distinct keys', async () => {
    const parent = await committed(async (client) => {
      const { rows } = await client.query<{ id: string }>(
        `select id from app_public.add_symbol_node(null, $1, 'folder')`,
        [`race-${crypto.randomUUID()}`],
      )
      return rows[0]!.id
    })
    const append = (slug: string) => (client: PoolClient) =>
      client.query(`select app_public.add_symbol_node($1, $2, 'folder')`, [
        parent,
        slug,
      ])
    await using owner = await openOwnerClient()
    try {
      expect(await race(append('one'), append('two'))).toBeNull()
      const { rows } = await owner.client.query<{ order_index: string }>(
        'select order_index from app_public.symbol_tree where parent_id = $1',
        [parent],
      )
      expect(new Set(rows.map((row) => row.order_index)).size).toBe(2)
    } finally {
      await owner.client.query(
        'delete from app_public.symbol_tree where id = $1 or parent_id = $1',
        [parent],
      )
    }
  })
})
