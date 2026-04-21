import { describe, expect, test } from 'vitest'

import {
  becomeUser,
  withAnonymous,
  withRootDb,
  withUser,
} from '../helpers/utils.js'

describe('audit_log', () => {
  describe('page triggers', () => {
    test('records PAGE_CREATED on add', () =>
      withUser(async (client) => {
        const {
          rows: [node],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'audited-page')`,
        )

        await client.query('RESET role')
        const { rows } = await client.query(
          `select al.*, apd.* from app_public.audit_log al
           join app_public.audit_page_detail apd on apd.audit_id = al.id
           where al.entity_id = $1`,
          [node.id],
        )

        expect(rows).toHaveLength(1)
        expect(rows[0].action).toBe('PAGE_CREATED')
        expect(rows[0].entity_type).toBe('page')
        expect(rows[0].slug).toBe('audited-page')
      }))

    test('records PAGE_MOVED when parent changes', () =>
      withUser(async (client) => {
        const {
          rows: [a],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'a')`,
        )
        const {
          rows: [b],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'b')`,
        )
        const {
          rows: [child],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'child')`,
          [a.id],
        )

        await client.query(`select * from app_public.move_tree_node($1, $2)`, [
          child.id,
          b.id,
        ])

        await client.query('RESET role')
        const { rows } = await client.query(
          `select al.action from app_public.audit_log al
           where al.entity_id = $1
           order by al.created_at`,
          [child.id],
        )

        expect(rows.map((r: { action: string }) => r.action)).toContain(
          'PAGE_MOVED',
        )
      }))

    test('records PAGE_DELETED on delete', () =>
      withUser(async (client) => {
        const {
          rows: [node],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'to-delete')`,
        )
        const nodeId = node.id

        await client.query(`select * from app_public.delete_tree_node($1)`, [
          nodeId,
        ])

        await client.query('RESET role')
        const { rows } = await client.query(
          `select al.action from app_public.audit_log al
           where al.entity_id = $1
           order by al.created_at`,
          [nodeId],
        )

        expect(rows.map((r: { action: string }) => r.action)).toContain(
          'PAGE_DELETED',
        )
      }))
  })

  describe('symbol triggers', () => {
    test('records SYMBOL_CREATED on add', () =>
      withUser(async (client) => {
        const {
          rows: [node],
        } = await client.query(
          `select * from app_public.add_symbol_node(null, 'nav', 'folder')`,
        )

        await client.query('RESET role')
        const { rows } = await client.query(
          `select al.action, al.entity_type from app_public.audit_log al
           where al.entity_id = $1`,
          [node.id],
        )

        expect(rows).toHaveLength(1)
        expect(rows[0].action).toBe('SYMBOL_CREATED')
        expect(rows[0].entity_type).toBe('symbol')
      }))
  })

  describe('RLS', () => {
    test('admin can read audit log', () =>
      withRootDb(async (client) => {
        await becomeUser(
          client,
          'admin-user',
          'admin@test.com',
          'Admin',
          'admin',
        )

        const { rows } = await client.query(
          `select count(*) from app_public.audit_log`,
        )
        expect(rows[0].count).toBeDefined()
      }))

    test('regular user cannot read audit log', () =>
      withUser(async (client) => {
        const { rows } = await client.query(
          `select count(*)::int from app_public.audit_log`,
        )
        expect(rows[0].count).toBe(0)
      }))

    test('anonymous cannot read audit log', () =>
      withAnonymous(async (client) => {
        await expect(
          client.query(`select count(*)::int from app_public.audit_log`),
        ).rejects.toThrow('permission denied')
      }))
  })
})
