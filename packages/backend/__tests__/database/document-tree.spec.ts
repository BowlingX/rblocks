import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { config } from '#config.js'

import {
  becomeOwner,
  withAnonymous,
  withRootDb,
  withUser,
} from '../helpers/pg-session.js'
import {
  addTreeFolder,
  addTreeNode,
  createDocumentWithContent,
  fetchSubtreeSlugs,
  moveTreeNode,
  setupTwoRootsWithChild,
} from '../helpers/tree.js'

async function dropToContentRead(client: PoolClient) {
  await client.query(
    `select set_config('jwt.claims.permissions', 'content_read', true)`,
  )
}

describe('document_tree', () => {
  describe('add_tree_node', () => {
    test('creates a root node with correct path and slug_path', () =>
      withUser(async (client) => {
        const node = await addTreeNode(client, null, 'products')

        expect(node.parent_id).toBeNull()
        expect(node.slug).toBe('products')
        expect(node.path).toBe(node.id.replaceAll('-', '_'))
        expect(node.slug_path).toBe('products')
        expect(node.name).toBe('')
        expect(node.type).toBeNull()
        expect(node.node_type).toBe('document')
      }))

    test('appends after the last sibling without an order index', () =>
      withUser(async (client) => {
        const parent = await addTreeNode(client, null, 'appends')
        await addTreeNode(client, parent.id, 'first', 'a5')
        const next = await addTreeNode(client, parent.id, 'second')
        expect(next.order_index).toBe('a6')
      }))

    test('refuses a parent that does not exist', () =>
      withUser(async (client) => {
        await expect(
          addTreeNode(client, crypto.randomUUID(), 'orphan'),
        ).rejects.toMatchObject({ code: 'BL026' })
      }))

    test('places a key another sibling holds right after that sibling', () =>
      withUser(async (client) => {
        const parent = await addTreeNode(client, null, 'places')
        await addTreeNode(client, parent.id, 'first', 'a1')
        const last = await addTreeNode(client, parent.id, 'last', 'a3')
        const added = await addTreeNode(client, parent.id, 'added', 'a1')
        expect(added.order_index).toBe('a2')
        const other = await addTreeNode(client, null, 'other')
        const key = async (sql: string, values: unknown[]) =>
          (await client.query<{ order_index: string }>(sql, values)).rows[0]!
            .order_index
        expect(
          await key(
            'select order_index from app_public.move_tree_node($1, $2, $3)',
            [other.id, parent.id, 'a2'],
          ),
        ).toBe('a2V')
        expect(
          await key(
            'select order_index from app_public.reorder_tree_node($1, $2)',
            [last.id, 'a1'],
          ),
        ).toBe('a1V')
      }))

    test('creates a child node with parent path prefix', () =>
      withUser(async (client) => {
        const parent = await addTreeNode(client, null, 'products')
        const child = await addTreeNode(client, parent.id, 'widgets')

        expect(child.parent_id).toBe(parent.id)
        expect(child.slug).toBe('widgets')
        expect(child.path).toBe(
          `${parent.id.replaceAll('-', '_')}.${child.id.replaceAll('-', '_')}`,
        )
        expect(child.slug_path).toBe('products/widgets')
      }))

    test('creates node with document reference, name and type', () =>
      withUser(async (client) => {
        const documentId = await createDocumentWithContent(client, 'test')
        const {
          rows: [node],
        } = await client.query(
          `select * from app_public.add_tree_node(null, 'my-page', $1, 'a0', $2, $3)`,
          [documentId, 'My Page', 'page'],
        )

        expect(node.document_id).toBe(documentId)
        expect(node.name).toBe('My Page')
        expect(node.type).toBe('page')
        expect(node.node_type).toBe('document')
      }))

    test('renames a node via direct update', () =>
      withUser(async (client) => {
        const node = await addTreeNode(client, null, 'about')

        await client.query(
          `update app_public.document_tree set name = $1 where id = $2`,
          ['About Us', node.id],
        )

        const {
          rows: [renamed],
        } = await client.query(
          `select * from app_public.document_tree where id = $1`,
          [node.id],
        )
        expect(renamed.name).toBe('About Us')
        expect(renamed.slug).toBe('about')
      }))

    test('enforces slug uniqueness per parent', () =>
      withUser(async (client) => {
        await addTreeNode(client, null, 'about')
        await expect(addTreeNode(client, null, 'about')).rejects.toThrow(
          'duplicate key',
        )
      }))

    test('allows same slug under different parents', () =>
      withUser(async (client) => {
        const p1 = await addTreeNode(client, null, 'section-a')
        const p2 = await addTreeNode(client, null, 'section-b')
        const c1 = await addTreeNode(client, p1.id, 'intro')
        const c2 = await addTreeNode(client, p2.id, 'intro')

        expect(c1.slug).toBe('intro')
        expect(c2.slug).toBe('intro')
        expect(c1.slug_path).toBe('section-a/intro')
        expect(c2.slug_path).toBe('section-b/intro')
      }))
  })

  describe('tree_children', () => {
    test('returns children ordered by order_index', () =>
      withUser(async (client) => {
        const parent = await addTreeNode(client, null, 'root')
        await addTreeNode(client, parent.id, 'charlie', 'c')
        await addTreeNode(client, parent.id, 'alpha', 'a')
        await addTreeNode(client, parent.id, 'bravo', 'b')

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
        await addTreeNode(client, null, 'root-a', 'a')
        await addTreeNode(client, null, 'root-b', 'b')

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
        const { b, child } = await setupTwoRootsWithChild(client)

        const moved = await moveTreeNode(client, child.id, b.id)

        expect(moved.parent_id).toBe(b.id)
        expect(moved.slug_path).toBe('b/child')
        expect(moved.path).toContain(b.id.replaceAll('-', '_'))
      }))

    test('updates descendant paths on move', () =>
      withUser(async (client) => {
        const { b, child } = await setupTwoRootsWithChild(client)
        const grandchild = await addTreeNode(client, child.id, 'grandchild')

        await moveTreeNode(client, child.id, b.id)

        const {
          rows: [updated],
        } = await client.query(
          `select * from app_public.document_tree where id = $1`,
          [grandchild.id],
        )

        expect(updated.slug_path).toBe('b/child/grandchild')
      }))

    test('prevents cycle - moving node into its own subtree', () =>
      withUser(async (client) => {
        const parent = await addTreeNode(client, null, 'parent')
        const child = await addTreeNode(client, parent.id, 'child')

        await expect(moveTreeNode(client, parent.id, child.id)).rejects.toThrow(
          'Cannot move node into its own subtree',
        )
      }))

    test('moves node to root level', () =>
      withUser(async (client) => {
        const parent = await addTreeNode(client, null, 'parent')
        const child = await addTreeNode(client, parent.id, 'child')

        const moved = await moveTreeNode(client, child.id, null)

        expect(moved.parent_id).toBeNull()
        expect(moved.slug_path).toBe('child')
      }))
  })

  describe('rename_tree_node_slug', () => {
    test('renames slug and updates slug_path for node and descendants', () =>
      withUser(async (client) => {
        const parent = await addTreeNode(client, null, 'old-name')
        const child = await addTreeNode(client, parent.id, 'child')

        const {
          rows: [renamed],
        } = await client.query(
          `select * from app_public.rename_tree_node_slug($1, 'new-name')`,
          [parent.id],
        )

        expect(renamed.slug).toBe('new-name')
        expect(renamed.slug_path).toBe('new-name')

        const {
          rows: [updatedChild],
        } = await client.query(
          `select * from app_public.document_tree where id = $1`,
          [child.id],
        )
        expect(updatedChild.slug_path).toBe('new-name/child')
      }))
  })

  describe('delete_tree_node', () => {
    test('deletes node and cascades to children', () =>
      withUser(async (client) => {
        const parent = await addTreeNode(client, null, 'parent')
        const child = await addTreeNode(client, parent.id, 'child')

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
        const parent = await addTreeNode(client, null, 'products')
        const child = await addTreeNode(client, parent.id, 'widgets')

        const {
          rows: [resolved],
        } = await client.query(
          `select * from app_public.resolve_tree_path('products/widgets')`,
        )

        expect(resolved.id).toBe(child.id)
      }))

    test('resolves slug with hyphens', () =>
      withUser(async (client) => {
        await addTreeNode(client, null, 'about-us')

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
        const root = await addTreeNode(client, null, 'root')
        await addTreeNode(client, root.id, 'child-a', 'a')
        await addTreeNode(client, root.id, 'child-b', 'b')

        const { rows } = await client.query(
          `select * from app_public.fetch_subtree(null)`,
        )

        expect(rows.length).toBeGreaterThanOrEqual(3)
      }))

    test('returns subtree of a specific node', () =>
      withUser(async (client) => {
        const root = await addTreeNode(client, null, 'root')
        const child = await addTreeNode(client, root.id, 'child')
        await addTreeNode(client, child.id, 'grandchild')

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
        const root = await addTreeNode(client, null, 'root', 'a0')
        await addTreeNode(client, root.id, 'charlie', 'c')
        await addTreeNode(client, root.id, 'alpha', 'a')
        await addTreeNode(client, root.id, 'bravo', 'b')

        expect(await fetchSubtreeSlugs(client, root.id)).toEqual([
          'root',
          'alpha',
          'bravo',
          'charlie',
        ])
      }))

    test('maintains order after reordering a node', () =>
      withUser(async (client) => {
        const root = await addTreeNode(client, null, 'root', 'a0')
        const a = await addTreeNode(client, root.id, 'first', 'a')
        await addTreeNode(client, root.id, 'second', 'b')
        await addTreeNode(client, root.id, 'third', 'c')

        await client.query(
          `select * from app_public.reorder_tree_node($1, 'd')`,
          [a.id],
        )

        expect(await fetchSubtreeSlugs(client, root.id)).toEqual([
          'root',
          'second',
          'third',
          'first',
        ])
      }))

    test('maintains order after multiple reorders', () =>
      withUser(async (client) => {
        const root = await addTreeNode(client, null, 'root', 'a0')
        const a = await addTreeNode(client, root.id, 'a', 'a')
        const b = await addTreeNode(client, root.id, 'b', 'b')
        const c = await addTreeNode(client, root.id, 'c', 'c')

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

        expect(await fetchSubtreeSlugs(client, root.id)).toEqual([
          'root',
          'b',
          'c',
          'a',
        ])
      }))

    test('orders children correctly across nested levels', () =>
      withUser(async (client) => {
        const root = await addTreeNode(client, null, 'root', 'a0')
        const parent1 = await addTreeNode(client, root.id, 'parent-1', 'a')
        const parent2 = await addTreeNode(client, root.id, 'parent-2', 'b')
        await addTreeNode(client, parent1.id, 'p1-beta', 'b')
        await addTreeNode(client, parent1.id, 'p1-alpha', 'a')
        await addTreeNode(client, parent2.id, 'p2-only', 'a')

        expect(await fetchSubtreeSlugs(client, root.id)).toEqual([
          'root',
          'parent-1',
          'p1-alpha',
          'p1-beta',
          'parent-2',
          'p2-only',
        ])
      }))
  })

  describe('folders', () => {
    test('folder slug_path and slug are null', () =>
      withUser(async (client) => {
        const folder = await addTreeFolder(client, null, 'internal')

        expect(folder.node_type).toBe('folder')
        expect(folder.slug_path).toBeNull()
        expect(folder.slug).toBeNull()
        expect(folder.name).toBe('internal')
        expect(folder.document_id).toBeNull()
        expect(folder.type).toBeNull()
      }))

    test('rejects sibling folders with the same name (case-insensitive)', () =>
      withUser(async (client) => {
        await addTreeFolder(client, null, 'Archive')
        await expect(addTreeFolder(client, null, 'archive')).rejects.toThrow(
          'duplicate key',
        )
      }))

    test('allows same folder name under different parents', () =>
      withUser(async (client) => {
        const a = await addTreeFolder(client, null, 'group-a')
        const b = await addTreeFolder(client, null, 'group-b')
        const inA = await addTreeFolder(client, a.id, 'archive')
        const inB = await addTreeFolder(client, b.id, 'archive')
        expect(inA.parent_id).toBe(a.id)
        expect(inB.parent_id).toBe(b.id)
      }))

    test('document directly under folder has folder-free slug_path', () =>
      withUser(async (client) => {
        const folder = await addTreeFolder(client, null, 'internal')
        const doc = await addTreeNode(client, folder.id, 'about')

        expect(doc.slug_path).toBe('about')
        expect(doc.path).toContain(folder.id.replaceAll('-', '_'))
      }))

    test('document under three nested folders still has bare slug_path', () =>
      withUser(async (client) => {
        const f1 = await addTreeFolder(client, null, 'a')
        const f2 = await addTreeFolder(client, f1.id, 'b')
        const f3 = await addTreeFolder(client, f2.id, 'c')
        const doc = await addTreeNode(client, f3.id, 'leaf')

        expect(doc.slug_path).toBe('leaf')
      }))

    test('document with documents above folder ancestors has document-only prefix', () =>
      withUser(async (client) => {
        const folder = await addTreeFolder(client, null, 'group')
        const doc = await addTreeNode(client, folder.id, 'parent')
        const leaf = await addTreeNode(client, doc.id, 'leaf')

        expect(leaf.slug_path).toBe('parent/leaf')
      }))

    test('moving document into a folder strips its slug_path prefix', () =>
      withUser(async (client) => {
        const parent = await addTreeNode(client, null, 'parent')
        const child = await addTreeNode(client, parent.id, 'child')
        const folder = await addTreeFolder(client, null, 'archive')

        await moveTreeNode(client, child.id, folder.id)

        const {
          rows: [moved],
        } = await client.query(
          `select * from app_public.document_tree where id = $1`,
          [child.id],
        )
        expect(moved.slug_path).toBe('child')
      }))

    test('rejects folder placed under a document via move', () =>
      withUser(async (client) => {
        const doc = await addTreeNode(client, null, 'parent-doc')
        const folder = await addTreeFolder(client, null, 'orphan')

        await expect(moveTreeNode(client, folder.id, doc.id)).rejects.toThrow(
          'Folders can only live inside folders or at the root',
        )
      }))

    test('rejects two documents in different folders with the same slug', () =>
      withUser(async (client) => {
        const f1 = await addTreeFolder(client, null, 'folder-one')
        const f2 = await addTreeFolder(client, null, 'folder-two')
        await addTreeNode(client, f1.id, 'about')

        await expect(addTreeNode(client, f2.id, 'about')).rejects.toThrow(
          'document_tree_slug_path_unique',
        )
      }))

    test('rejects moving a document into a folder that would collide on slug_path', () =>
      withUser(async (client) => {
        const folderA = await addTreeFolder(client, null, 'archive-a')
        const folderB = await addTreeFolder(client, null, 'archive-b')
        const parentDoc = await addTreeNode(client, null, 'parent-doc')
        await addTreeNode(client, folderA.id, 'about')
        const nested = await addTreeNode(client, parentDoc.id, 'about')

        await expect(
          moveTreeNode(client, nested.id, folderB.id),
        ).rejects.toThrow('document_tree_slug_path_unique')
      }))

    test('moving document out of nested folder recomputes descendants', () =>
      withUser(async (client) => {
        const newHome = await addTreeNode(client, null, 'docs')
        const folder = await addTreeFolder(client, null, 'archive')
        const doc = await addTreeNode(client, folder.id, 'about')
        const sub = await addTreeNode(client, doc.id, 'team')

        await moveTreeNode(client, doc.id, newHome.id)

        const {
          rows: [movedDoc],
        } = await client.query(
          `select * from app_public.document_tree where id = $1`,
          [doc.id],
        )
        const {
          rows: [movedSub],
        } = await client.query(
          `select * from app_public.document_tree where id = $1`,
          [sub.id],
        )
        expect(movedDoc.slug_path).toBe('docs/about')
        expect(movedSub.slug_path).toBe('docs/about/team')
      }))

    test('renaming a folder name does not change descendant document slug_paths', () =>
      withUser(async (client) => {
        const folder = await addTreeFolder(client, null, 'Old Folder')
        const doc = await addTreeNode(client, folder.id, 'about')

        await client.query(
          `select * from app_public.rename_tree_node_name($1, $2)`,
          [folder.id, 'New Folder'],
        )

        const {
          rows: [updated],
        } = await client.query(
          `select * from app_public.document_tree where id = $1`,
          [doc.id],
        )
        expect(updated.slug_path).toBe('about')
      }))

    test('resolve_tree_path finds document under a folder', () =>
      withUser(async (client) => {
        const folder = await addTreeFolder(client, null, 'internal')
        const doc = await addTreeNode(client, folder.id, 'about')

        const {
          rows: [resolved],
        } = await client.query(
          `select * from app_public.resolve_tree_path('about')`,
        )

        expect(resolved.id).toBe(doc.id)
      }))

    test('rejects folder with a document parent', () =>
      withUser(async (client) => {
        const doc = await addTreeNode(client, null, 'parent-doc')

        await expect(addTreeFolder(client, doc.id, 'child')).rejects.toThrow(
          'Folders can only live inside folders or at the root',
        )
      }))

    test('rejects folder with a document_id', () =>
      withUser(async (client) => {
        const documentId = await createDocumentWithContent(client)
        await expect(
          client.query(
            `select * from app_public.add_tree_node(null, 'bad', $1, 'a0', '', null, 'folder')`,
            [documentId],
          ),
        ).rejects.toThrow('document_tree_shape_check')
      }))

    test('rejects document without a document_id', () =>
      withUser(async (client) => {
        await expect(
          client.query(
            `select * from app_public.add_tree_node(null, 'bad', null, 'a0', '', null, 'document')`,
          ),
        ).rejects.toThrow('document_tree_shape_check')
      }))
  })

  describe('RLS', () => {
    test('anonymous cannot select tree nodes', () =>
      withAnonymous(async (client) => {
        await expect(
          client.query(`select count(*) from app_public.document_tree`),
        ).rejects.toThrow(/permission denied/iu)
      }))

    test('anonymous cannot insert tree nodes', () =>
      withAnonymous(async (client) => {
        await expect(
          client.query(`select * from app_public.add_tree_node(null, 'test')`),
        ).rejects.toThrow(/permission denied/iu)
      }))

    test('content_read_published reads published-mirrored nodes, not unpublished drafts', () =>
      withRootDb(async (client) => {
        await becomeOwner(client)
        const {
          rows: [doc],
        } = await client.query<{ id: string }>(
          `insert into app_public.document (id) values (uuidv7()) returning id`,
        )
        const {
          rows: [node],
        } = await client.query<{ id: string }>(
          `insert into app_public.document_tree (id, document_id, path, slug, slug_path, node_type)
           values (uuidv7(), $1, replace(uuidv7()::text, '-', '_')::ltree, 'sec-draft', 'sec-draft', 'document')
           returning id`,
          [doc!.id],
        )

        const visibleToReadPublished = async () => {
          await client.query(
            `select set_config('role', $1::text, true),
                    set_config('jwt.claims.user_id', 'svc', true),
                    set_config('jwt.claims.permissions', 'content_read_published', true)`,
            [config.DB_ROLE_USER],
          )
          const { rows } = await client.query<{ n: number }>(
            `select count(*)::int as n from app_public.document_tree where id = $1`,
            [node!.id],
          )
          return rows[0]!.n
        }

        // Unpublished draft node: hidden from the published-only identity.
        expect(await visibleToReadPublished()).toBe(0)

        // Mirror it into published_tree (what an applied publish does) → visible.
        await becomeOwner(client)
        await client.query(
          `insert into app_public.published_tree (id, document_id, path, slug, slug_path, node_type)
           values ($1::uuid, $2::uuid, replace($1::text, '-', '_')::ltree, 'sec-draft', 'sec-draft', 'document')`,
          [node!.id, doc!.id],
        )
        expect(await visibleToReadPublished()).toBe(1)
      }))

    // These run through SECURITY DEFINER impls, so RLS never sees them.
    test('content_read alone cannot move nodes', () =>
      withUser(async (client) => {
        const parent = await addTreeNode(client, null, 'parent')
        const child = await addTreeNode(client, null, 'child')
        await dropToContentRead(client)

        await expect(moveTreeNode(client, child.id, parent.id)).rejects.toThrow(
          /content_write permission required/iu,
        )
      }))

    test('content_read alone cannot re-slug nodes', () =>
      withUser(async (client) => {
        const node = await addTreeNode(client, null, 'child')
        await dropToContentRead(client)

        await expect(
          client.query(
            `select * from app_public.rename_tree_node_slug($1, 'renamed')`,
            [node.id],
          ),
        ).rejects.toThrow(/content_write permission required/iu)
      }))
  })
})
