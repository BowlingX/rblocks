import { describe, expect, test } from 'vitest'

import { becomeUser, withRootDb, withUser } from '../helpers/pg-session.js'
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
      const {
        rows: [doc],
      } = await client.query(
        `select v.document_id as id from app_public.create_document_with_content(uuidv7(), $1::bytea) v`,
        [Buffer.from('shared-symbol')],
      )
      const add = (slug: string) =>
        client.query(
          `select * from app_public.add_symbol_node(null, $1, 'symbol', $2)`,
          [slug, doc.id],
        )

      await add('first')
      await expect(add('second')).rejects.toMatchObject({ code: '23505' })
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
})
