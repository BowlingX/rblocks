import { describe, expect, test } from 'vitest'

import { withAnonymous, withUser } from '../helpers/utils.js'

describe('document_tree', () => {
  describe('add_tree_node', () => {
    test('creates a root node with correct path and slug_path', () =>
      withUser(async (client) => {
        const { rows } = await client.query(
          `select * from app_public.add_tree_node(null, 'products')`,
        )
        const node = rows[0]

        expect(node.parent_id).toBeNull()
        expect(node.slug).toBe('products')
        expect(node.path).toBe(node.id.replaceAll('-', '_'))
        expect(node.slug_path).toBe('products')
        expect(node.metadata).toEqual({})
      }))

    test('creates a child node with parent path prefix', () =>
      withUser(async (client) => {
        const {
          rows: [parent],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'products')`,
        )
        const {
          rows: [child],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'widgets')`,
          [parent.id],
        )

        expect(child.parent_id).toBe(parent.id)
        expect(child.slug).toBe('widgets')
        expect(child.path).toBe(
          `${parent.id.replaceAll('-', '_')}.${child.id.replaceAll('-', '_')}`,
        )
        expect(child.slug_path).toBe('products.widgets')
      }))

    test('creates node with document reference and metadata', () =>
      withUser(async (client) => {
        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning id`,
          [Buffer.from('test')],
        )
        const meta = { title: 'My Page', icon: 'file' }
        const {
          rows: [node],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'my-page', $1, 'a0', $2)`,
          [doc.id, JSON.stringify(meta)],
        )

        expect(node.document_id).toBe(doc.id)
        expect(node.metadata).toEqual(meta)
      }))

    test('enforces slug uniqueness per parent', () =>
      withUser(async (client) => {
        await client.query(
          `select * from app_public.add_tree_node(null, 'about')`,
        )
        await expect(
          client.query(`select * from app_public.add_tree_node(null, 'about')`),
        ).rejects.toThrow('duplicate key')
      }))

    test('allows same slug under different parents', () =>
      withUser(async (client) => {
        const {
          rows: [p1],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'section-a')`,
        )
        const {
          rows: [p2],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'section-b')`,
        )
        const {
          rows: [c1],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'intro')`,
          [p1.id],
        )
        const {
          rows: [c2],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'intro')`,
          [p2.id],
        )

        expect(c1.slug).toBe('intro')
        expect(c2.slug).toBe('intro')
        expect(c1.slug_path).toBe('section_a.intro')
        expect(c2.slug_path).toBe('section_b.intro')
      }))
  })

  describe('tree_children', () => {
    test('returns children ordered by order_index', () =>
      withUser(async (client) => {
        const {
          rows: [parent],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'root')`,
        )
        await client.query(
          `select * from app_public.add_tree_node($1, 'charlie', null, 'c')`,
          [parent.id],
        )
        await client.query(
          `select * from app_public.add_tree_node($1, 'alpha', null, 'a')`,
          [parent.id],
        )
        await client.query(
          `select * from app_public.add_tree_node($1, 'bravo', null, 'b')`,
          [parent.id],
        )

        const { rows } = await client.query(
          `select * from app_public.tree_children($1)`,
          [parent.id],
        )

        expect(rows).toHaveLength(3)
        expect(rows[0].slug).toBe('alpha')
        expect(rows[1].slug).toBe('bravo')
        expect(rows[2].slug).toBe('charlie')
      }))

    test('returns root-level nodes when parent_id is null', () =>
      withUser(async (client) => {
        await client.query(
          `select * from app_public.add_tree_node(null, 'root-a', null, 'a')`,
        )
        await client.query(
          `select * from app_public.add_tree_node(null, 'root-b', null, 'b')`,
        )

        const { rows } = await client.query(
          `select * from app_public.tree_children(null)`,
        )

        expect(rows.length).toBeGreaterThanOrEqual(2)
        expect(rows[0].slug).toBe('root-a')
      }))
  })

  describe('move_tree_node', () => {
    test('moves node to new parent and updates paths', () =>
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

        const {
          rows: [moved],
        } = await client.query(
          `select * from app_public.move_tree_node($1, $2)`,
          [child.id, b.id],
        )

        expect(moved.parent_id).toBe(b.id)
        expect(moved.slug_path).toBe('b.child')
        expect(moved.path).toContain(b.id.replaceAll('-', '_'))
      }))

    test('updates descendant paths on move', () =>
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
        const {
          rows: [grandchild],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'grandchild')`,
          [child.id],
        )

        await client.query(`select * from app_public.move_tree_node($1, $2)`, [
          child.id,
          b.id,
        ])

        const {
          rows: [updated],
        } = await client.query(
          `select * from app_public.document_tree where id = $1`,
          [grandchild.id],
        )

        expect(updated.slug_path).toBe('b.child.grandchild')
      }))

    test('prevents cycle - moving node into its own subtree', () =>
      withUser(async (client) => {
        const {
          rows: [parent],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'parent')`,
        )
        const {
          rows: [child],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'child')`,
          [parent.id],
        )

        await expect(
          client.query(`select * from app_public.move_tree_node($1, $2)`, [
            parent.id,
            child.id,
          ]),
        ).rejects.toThrow('Cannot move node into its own subtree')
      }))

    test('moves node to root level', () =>
      withUser(async (client) => {
        const {
          rows: [parent],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'parent')`,
        )
        const {
          rows: [child],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'child')`,
          [parent.id],
        )

        const {
          rows: [moved],
        } = await client.query(
          `select * from app_public.move_tree_node($1, null)`,
          [child.id],
        )

        expect(moved.parent_id).toBeNull()
        expect(moved.slug_path).toBe('child')
      }))
  })

  describe('rename_tree_node_slug', () => {
    test('renames slug and updates slug_path for node and descendants', () =>
      withUser(async (client) => {
        const {
          rows: [parent],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'old-name')`,
        )
        const {
          rows: [child],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'child')`,
          [parent.id],
        )

        const {
          rows: [renamed],
        } = await client.query(
          `select * from app_public.rename_tree_node_slug($1, 'new-name')`,
          [parent.id],
        )

        expect(renamed.slug).toBe('new-name')
        expect(renamed.slug_path).toBe('new_name')

        const {
          rows: [updatedChild],
        } = await client.query(
          `select * from app_public.document_tree where id = $1`,
          [child.id],
        )
        expect(updatedChild.slug_path).toBe('new_name.child')
      }))
  })

  describe('delete_tree_node', () => {
    test('deletes node and cascades to children', () =>
      withUser(async (client) => {
        const {
          rows: [parent],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'parent')`,
        )
        const {
          rows: [child],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'child')`,
          [parent.id],
        )

        await client.query(`select * from app_public.delete_tree_node($1)`, [
          parent.id,
        ])

        const { rows } = await client.query(
          `select * from app_public.document_tree where id = any($1)`,
          [[parent.id, child.id]],
        )
        expect(rows).toHaveLength(0)
      }))
  })

  describe('resolve_tree_path', () => {
    test('resolves URL path to tree node', () =>
      withUser(async (client) => {
        const {
          rows: [parent],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'products')`,
        )
        const {
          rows: [child],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'widgets')`,
          [parent.id],
        )

        const {
          rows: [resolved],
        } = await client.query(
          `select * from app_public.resolve_tree_path('products/widgets')`,
        )

        expect(resolved.id).toBe(child.id)
      }))

    test('resolves slug with hyphens', () =>
      withUser(async (client) => {
        await client.query(
          `select * from app_public.add_tree_node(null, 'about-us')`,
        )

        const {
          rows: [resolved],
        } = await client.query(
          `select * from app_public.resolve_tree_path('about-us')`,
        )

        expect(resolved.slug).toBe('about-us')
      }))

    test('returns null for non-existent path', () =>
      withUser(async (client) => {
        const { rows } = await client.query(
          `select * from app_public.resolve_tree_path('does/not/exist')`,
        )

        expect(rows[0].id).toBeNull()
      }))
  })

  describe('fetch_subtree', () => {
    test('returns entire tree when root_id is null', () =>
      withUser(async (client) => {
        const {
          rows: [root],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'root')`,
        )
        await client.query(
          `select * from app_public.add_tree_node($1, 'child-a', null, 'a')`,
          [root.id],
        )
        await client.query(
          `select * from app_public.add_tree_node($1, 'child-b', null, 'b')`,
          [root.id],
        )

        const { rows } = await client.query(
          `select * from app_public.fetch_subtree(null)`,
        )

        expect(rows.length).toBeGreaterThanOrEqual(3)
      }))

    test('returns subtree of a specific node', () =>
      withUser(async (client) => {
        const {
          rows: [root],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'root')`,
        )
        const {
          rows: [child],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'child')`,
          [root.id],
        )
        await client.query(
          `select * from app_public.add_tree_node($1, 'grandchild')`,
          [child.id],
        )

        const { rows } = await client.query(
          `select * from app_public.fetch_subtree($1)`,
          [child.id],
        )

        expect(rows).toHaveLength(2)
        expect(rows[0].slug).toBe('child')
        expect(rows[1].slug).toBe('grandchild')
      }))
  })

  describe('fetch_subtree ordering', () => {
    test('returns siblings sorted by order_index', () =>
      withUser(async (client) => {
        const {
          rows: [root],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'root', null, 'a0')`,
        )
        await client.query(
          `select * from app_public.add_tree_node($1, 'charlie', null, 'c')`,
          [root.id],
        )
        await client.query(
          `select * from app_public.add_tree_node($1, 'alpha', null, 'a')`,
          [root.id],
        )
        await client.query(
          `select * from app_public.add_tree_node($1, 'bravo', null, 'b')`,
          [root.id],
        )

        const { rows } = await client.query(
          `select * from app_public.fetch_subtree($1)`,
          [root.id],
        )

        expect(rows).toHaveLength(4)
        expect(rows[0].slug).toBe('root')
        expect(rows[1].slug).toBe('alpha')
        expect(rows[2].slug).toBe('bravo')
        expect(rows[3].slug).toBe('charlie')
      }))

    test('maintains order after reordering a node', () =>
      withUser(async (client) => {
        const {
          rows: [root],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'root', null, 'a0')`,
        )
        const {
          rows: [a],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'first', null, 'a')`,
          [root.id],
        )
        await client.query(
          `select * from app_public.add_tree_node($1, 'second', null, 'b')`,
          [root.id],
        )
        await client.query(
          `select * from app_public.add_tree_node($1, 'third', null, 'c')`,
          [root.id],
        )

        await client.query(
          `select * from app_public.reorder_tree_node($1, 'd')`,
          [a.id],
        )

        const { rows } = await client.query(
          `select * from app_public.fetch_subtree($1)`,
          [root.id],
        )

        expect(rows.map((r: { slug: string }) => r.slug)).toEqual([
          'root',
          'second',
          'third',
          'first',
        ])
      }))

    test('maintains order after multiple reorders', () =>
      withUser(async (client) => {
        const {
          rows: [root],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'root', null, 'a0')`,
        )
        const {
          rows: [a],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'a', null, 'a')`,
          [root.id],
        )
        const {
          rows: [b],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'b', null, 'b')`,
          [root.id],
        )
        const {
          rows: [c],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'c', null, 'c')`,
          [root.id],
        )

        await client.query(
          `select * from app_public.reorder_tree_node($1, 'd')`,
          [a.id],
        )
        await client.query(
          `select * from app_public.reorder_tree_node($1, 'aV')`,
          [c.id],
        )
        await client.query(
          `select * from app_public.reorder_tree_node($1, 'a')`,
          [b.id],
        )

        const { rows } = await client.query(
          `select * from app_public.fetch_subtree($1)`,
          [root.id],
        )

        expect(rows.map((r: { slug: string }) => r.slug)).toEqual([
          'root',
          'b',
          'c',
          'a',
        ])
      }))

    test('orders children correctly across nested levels', () =>
      withUser(async (client) => {
        const {
          rows: [root],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'root', null, 'a0')`,
        )
        const {
          rows: [parent1],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'parent-1', null, 'a')`,
          [root.id],
        )
        const {
          rows: [parent2],
        } = await client.query(
          `select * from app_public.add_tree_node($1, 'parent-2', null, 'b')`,
          [root.id],
        )
        await client.query(
          `select * from app_public.add_tree_node($1, 'p1-beta', null, 'b')`,
          [parent1.id],
        )
        await client.query(
          `select * from app_public.add_tree_node($1, 'p1-alpha', null, 'a')`,
          [parent1.id],
        )
        await client.query(
          `select * from app_public.add_tree_node($1, 'p2-only', null, 'a')`,
          [parent2.id],
        )

        const { rows } = await client.query(
          `select * from app_public.fetch_subtree($1)`,
          [root.id],
        )

        expect(rows.map((r: { slug: string }) => r.slug)).toEqual([
          'root',
          'parent-1',
          'p1-alpha',
          'p1-beta',
          'parent-2',
          'p2-only',
        ])
      }))
  })

  describe('RLS', () => {
    test('anonymous can select tree nodes', () =>
      withAnonymous(async (client) => {
        const { rows } = await client.query(
          `select count(*) from app_public.document_tree`,
        )
        expect(rows[0].count).toBeDefined()
      }))

    test('anonymous cannot insert tree nodes', () =>
      withAnonymous(async (client) => {
        await expect(
          client.query(`select * from app_public.add_tree_node(null, 'test')`),
        ).rejects.toThrow('Permission denied')
      }))
  })
})
