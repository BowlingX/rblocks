import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { withAnonymous, withUser } from './pg-session.js'

export interface TypedTreeSuiteConfig {
  /** Lowercase, singular: `symbol` or `template`. */
  entity: string
  /** Lowercase, plural: `symbols` or `templates`. Defaults to `${entity}s`. */
  entityPlural?: string
  /** Capitalised plural for error messages: `Symbols` or `Templates`. */
  entityPluralTitle: string
  /** Table name: `symbol_tree` or `template_tree`. */
  treeTable: string
  /** Public functions on `app_public`. */
  addNodeFn: string
  moveNodeFn: string
  resolvePathFn: string
  /** Constraint name the document-check raises on bad inserts. */
  documentCheckConstraint: string
}

export function defineTypedTreeSuite(config: TypedTreeSuiteConfig) {
  const {
    entity,
    entityPlural = `${entity}s`,
    entityPluralTitle,
    treeTable,
    addNodeFn,
    moveNodeFn,
    resolvePathFn,
    documentCheckConstraint,
  } = config
  const parentShapeError = `${entityPluralTitle} and folders can only live inside folders or at the root`

  async function createDocFolderEntity(client: PoolClient, folderSlug: string) {
    const {
      rows: [doc],
    } = await client.query(
      `select v.document_id as id from app_public.create_document_with_content(uuidv7(), $1::bytea) v`,
      [Buffer.from('test')],
    )
    const {
      rows: [folder],
    } = await client.query(
      `select * from app_public.${addNodeFn}(null, $1, 'folder')`,
      [folderSlug],
    )
    const {
      rows: [item],
    } = await client.query(
      `select * from app_public.${addNodeFn}($1, 'header', '${entity}', $2)`,
      [folder.id, doc.id],
    )
    return { doc, folder, item }
  }

  describe('add node', () => {
    test('creates a folder node without document', () =>
      withUser(async (client) => {
        const {
          rows: [node],
        } = await client.query(
          `select * from app_public.${addNodeFn}(null, 'navigation', 'folder')`,
        )

        expect(node.slug).toBe('navigation')
        expect(node.node_type).toBe('folder')
        expect(node.document_id).toBeNull()
        expect(node.slug_path).toBe('navigation')
      }))

    test(`creates a ${entity} node with document`, () =>
      withUser(async (client) => {
        const {
          rows: [doc],
        } = await client.query(
          `select v.document_id as id from app_public.create_document_with_content(uuidv7(), $1::bytea) v`,
          [Buffer.from(`${entity}-data`)],
        )
        const {
          rows: [folder],
        } = await client.query(
          `select * from app_public.${addNodeFn}(null, 'navigation', 'folder')`,
        )
        const {
          rows: [item],
        } = await client.query(
          `select * from app_public.${addNodeFn}($1, 'header', '${entity}', $2)`,
          [folder.id, doc.id],
        )

        expect(item.node_type).toBe(entity)
        expect(item.document_id).toBe(doc.id)
        expect(item.slug_path).toBe('navigation/header')
      }))

    test('rejects folder with document_id', () =>
      withUser(async (client) => {
        const {
          rows: [doc],
        } = await client.query(
          `select v.document_id as id from app_public.create_document_with_content(uuidv7(), $1::bytea) v`,
          [Buffer.from('test')],
        )
        await expect(
          client.query(
            `select * from app_public.${addNodeFn}(null, 'bad-folder', 'folder', $1)`,
            [doc.id],
          ),
        ).rejects.toThrow(documentCheckConstraint)
      }))

    test(`rejects ${entity} without document_id`, () =>
      withUser(async (client) => {
        await expect(
          client.query(
            `select * from app_public.${addNodeFn}(null, 'bad-${entity}', '${entity}')`,
          ),
        ).rejects.toThrow(documentCheckConstraint)
      }))
  })

  describe('parent shape', () => {
    test(`rejects ${entity} with a ${entity} parent`, () =>
      withUser(async (client) => {
        const {
          rows: [doc1],
        } = await client.query(
          `select v.document_id as id from app_public.create_document_with_content(uuidv7(), $1::bytea) v`,
          [Buffer.from('a')],
        )
        const {
          rows: [doc2],
        } = await client.query(
          `select v.document_id as id from app_public.create_document_with_content(uuidv7(), $1::bytea) v`,
          [Buffer.from('b')],
        )
        const {
          rows: [folder],
        } = await client.query(
          `select * from app_public.${addNodeFn}(null, 'group', 'folder')`,
        )
        const {
          rows: [first],
        } = await client.query(
          `select * from app_public.${addNodeFn}($1, 'first', '${entity}', $2)`,
          [folder.id, doc1.id],
        )

        await expect(
          client.query(
            `select * from app_public.${addNodeFn}($1, 'second', '${entity}', $2)`,
            [first.id, doc2.id],
          ),
        ).rejects.toThrow(parentShapeError)
      }))

    test(`rejects folder with a ${entity} parent`, () =>
      withUser(async (client) => {
        const { item } = await createDocFolderEntity(client, 'group')

        await expect(
          client.query(
            `select * from app_public.${addNodeFn}($1, 'sub-folder', 'folder')`,
            [item.id],
          ),
        ).rejects.toThrow(parentShapeError)
      }))

    test(`rejects moving a folder into a ${entity}`, () =>
      withUser(async (client) => {
        const { item } = await createDocFolderEntity(client, 'outer')
        const {
          rows: [orphan],
        } = await client.query(
          `select * from app_public.${addNodeFn}(null, 'orphan', 'folder')`,
        )

        await expect(
          client.query(`select * from app_public.${moveNodeFn}($1, $2)`, [
            orphan.id,
            item.id,
          ]),
        ).rejects.toThrow(parentShapeError)
      }))

    test('allows folder inside folder (nested folders)', () =>
      withUser(async (client) => {
        const {
          rows: [outer],
        } = await client.query(
          `select * from app_public.${addNodeFn}(null, 'outer', 'folder')`,
        )
        const {
          rows: [inner],
        } = await client.query(
          `select * from app_public.${addNodeFn}($1, 'inner', 'folder')`,
          [outer.id],
        )
        expect(inner.parent_id).toBe(outer.id)
        expect(inner.slug_path).toBe('outer/inner')
      }))
  })

  describe('tree operations', () => {
    test('moves node and updates paths', () =>
      withUser(async (client) => {
        const {
          rows: [a],
        } = await client.query(
          `select * from app_public.${addNodeFn}(null, 'group-a', 'folder')`,
        )
        const {
          rows: [b],
        } = await client.query(
          `select * from app_public.${addNodeFn}(null, 'group-b', 'folder')`,
        )
        const {
          rows: [doc],
        } = await client.query(
          `select v.document_id as id from app_public.create_document_with_content(uuidv7(), $1::bytea) v`,
          [Buffer.from('test')],
        )
        const {
          rows: [child],
        } = await client.query(
          `select * from app_public.${addNodeFn}($1, 'item', '${entity}', $2)`,
          [a.id, doc.id],
        )

        const {
          rows: [moved],
        } = await client.query(
          `select * from app_public.${moveNodeFn}($1, $2)`,
          [child.id, b.id],
        )

        expect(moved.parent_id).toBe(b.id)
        expect(moved.slug_path).toBe('group-b/item')
      }))

    test(`resolves ${entity} by path`, () =>
      withUser(async (client) => {
        const { item } = await createDocFolderEntity(client, 'navigation')

        const {
          rows: [resolved],
        } = await client.query(
          `select * from app_public.${resolvePathFn}('navigation/header')`,
        )

        expect(resolved.id).toBe(item.id)
      }))
  })

  describe('RLS', () => {
    test(`anonymous cannot read ${entityPlural}`, () =>
      withAnonymous(async (client) => {
        await expect(
          client.query(`select count(*) from app_public.${treeTable}`),
        ).rejects.toThrow(/permission denied/iu)
      }))

    test(`anonymous cannot create ${entityPlural}`, () =>
      withAnonymous(async (client) => {
        await expect(
          client.query(
            `select * from app_public.${addNodeFn}(null, 'test', 'folder')`,
          ),
        ).rejects.toThrow(/permission denied/iu)
      }))
  })
}
