import type { PoolClient } from 'pg'

import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import { openOwnerClient, withUser } from '../helpers/pg-session.js'
import { committed, race } from '../helpers/races.js'
import {
  addTypedTreeFolder,
  createDocumentWithContent,
} from '../helpers/tree.js'
import { defineTypedTreeSuite } from '../helpers/typed-tree-suite.js'

describe('template_tree', () => {
  defineTypedTreeSuite({
    entity: 'template',
    entityPluralTitle: 'Templates',
    treeTable: 'template_tree',
    addNodeFn: 'add_template_node',
    moveNodeFn: 'move_template_node',
    resolvePathFn: 'resolve_template_path',
    documentCheckConstraint: 'template_tree_document_check',
  })

  test('rejects a second template node for the same document', () =>
    withUser(async (client) => {
      const documentId = await createDocumentWithContent(client)
      const add = (slug: string) =>
        client.query(
          `select * from app_public.add_template_node(null, $1, 'template', $2)`,
          [slug, documentId],
        )

      await add('first')
      await expect(add('second')).rejects.toMatchObject({ code: '23505' })
    }))
})

const moveTemplateNode = (client: PoolClient, id: string, parent: string) =>
  client.query('select app_public.move_template_node($1, $2)', [id, parent])

describe('template_tree races', () => {
  test('lets only one of two crossing moves through', async () => {
    const [a, b] = await committed(async (client) => [
      await addTypedTreeFolder(
        client,
        'add_template_node',
        `race-a-${randomUUID()}`,
      ),
      await addTypedTreeFolder(
        client,
        'add_template_node',
        `race-b-${randomUUID()}`,
      ),
    ])
    try {
      const error = await race(
        (client) => moveTemplateNode(client, a, b),
        (client) => moveTemplateNode(client, b, a),
      )
      expect(error).toMatchObject({
        message: 'Cannot move node into its own subtree',
      })
    } finally {
      await using owner = await openOwnerClient()
      await owner.client.query(
        'delete from app_public.template_tree where id = any ($1::uuid[])',
        [[a, b]],
      )
    }
  })
})
