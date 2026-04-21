import { describe, expect, test } from 'vitest'

import { withAnonymous, withUser } from '../helpers/utils.js'

describe('symbol_tree', () => {
  describe('add_symbol_node', () => {
    test('creates a folder node without document', () =>
      withUser(async (client) => {
        const {
          rows: [node],
        } = await client.query(
          `select * from app_public.add_symbol_node(null, 'navigation', 'folder')`,
        )

        expect(node.slug).toBe('navigation')
        expect(node.node_type).toBe('folder')
        expect(node.document_id).toBeNull()
        expect(node.slug_path).toBe('navigation')
      }))

    test('creates a symbol node with document', () =>
      withUser(async (client) => {
        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning id`,
          [Buffer.from('symbol-data')],
        )
        const {
          rows: [folder],
        } = await client.query(
          `select * from app_public.add_symbol_node(null, 'navigation', 'folder')`,
        )
        const {
          rows: [symbol],
        } = await client.query(
          `select * from app_public.add_symbol_node($1, 'header', 'symbol', $2)`,
          [folder.id, doc.id],
        )

        expect(symbol.node_type).toBe('symbol')
        expect(symbol.document_id).toBe(doc.id)
        expect(symbol.slug_path).toBe('navigation.header')
      }))

    test('rejects folder with document_id', () =>
      withUser(async (client) => {
        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning id`,
          [Buffer.from('test')],
        )
        await expect(
          client.query(
            `select * from app_public.add_symbol_node(null, 'bad-folder', 'folder', $1)`,
            [doc.id],
          ),
        ).rejects.toThrow('symbol_tree_document_check')
      }))

    test('rejects symbol without document_id', () =>
      withUser(async (client) => {
        await expect(
          client.query(
            `select * from app_public.add_symbol_node(null, 'bad-symbol', 'symbol')`,
          ),
        ).rejects.toThrow('symbol_tree_document_check')
      }))
  })

  describe('tree operations', () => {
    test('moves node and updates paths', () =>
      withUser(async (client) => {
        const {
          rows: [a],
        } = await client.query(
          `select * from app_public.add_symbol_node(null, 'group-a', 'folder')`,
        )
        const {
          rows: [b],
        } = await client.query(
          `select * from app_public.add_symbol_node(null, 'group-b', 'folder')`,
        )
        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning id`,
          [Buffer.from('test')],
        )
        const {
          rows: [child],
        } = await client.query(
          `select * from app_public.add_symbol_node($1, 'item', 'symbol', $2)`,
          [a.id, doc.id],
        )

        const {
          rows: [moved],
        } = await client.query(
          `select * from app_public.move_symbol_node($1, $2)`,
          [child.id, b.id],
        )

        expect(moved.parent_id).toBe(b.id)
        expect(moved.slug_path).toBe('group_b.item')
      }))

    test('resolves symbol by path', () =>
      withUser(async (client) => {
        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning id`,
          [Buffer.from('test')],
        )
        const {
          rows: [folder],
        } = await client.query(
          `select * from app_public.add_symbol_node(null, 'navigation', 'folder')`,
        )
        const {
          rows: [symbol],
        } = await client.query(
          `select * from app_public.add_symbol_node($1, 'header', 'symbol', $2)`,
          [folder.id, doc.id],
        )

        const {
          rows: [resolved],
        } = await client.query(
          `select * from app_public.resolve_symbol_path('navigation/header')`,
        )

        expect(resolved.id).toBe(symbol.id)
      }))
  })

  describe('RLS', () => {
    test('anonymous can read symbols', () =>
      withAnonymous(async (client) => {
        const { rows } = await client.query(
          `select count(*) from app_public.symbol_tree`,
        )
        expect(rows[0].count).toBeDefined()
      }))

    test('anonymous cannot create symbols', () =>
      withAnonymous(async (client) => {
        await expect(
          client.query(
            `select * from app_public.add_symbol_node(null, 'test', 'folder')`,
          ),
        ).rejects.toThrow('Permission denied')
      }))
  })
})
