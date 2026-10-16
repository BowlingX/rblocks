import { describe, expect, test } from 'vitest'

import { withAnonymous, withRootDb, withUser } from '../helpers/pg-session.js'
import { createDocumentWithContent } from '../helpers/tree.js'

describe('app_public.document', () => {
  test('authenticated user can create a document + its baseline variant', () =>
    withUser(async (client) => {
      const documentId = await createDocumentWithContent(client, 'test-data')

      const { rows: selected } = await client.query(
        `select v.display_name, v.order_index, v.data
         from app_public.document_variant v
         where v.id = app_private.baseline_variant_id($1)`,
        [documentId],
      )
      expect(selected).toHaveLength(1)
      expect(selected[0].display_name).toBe('Default')
      expect(selected[0].order_index).toBe('a0')
      expect(selected[0].data.toString()).toBe('test-data')
    }))

  test('create_document_with_content is idempotent — replaying the same rowId returns the existing baseline (first write wins)', () =>
    withUser(async (client) => {
      const documentId = (
        await client.query<{ id: string }>(`select uuidv7() as id`)
      ).rows[0]!.id

      const {
        rows: [first],
      } = await client.query<{ id: string }>(
        `select id from app_public.create_document_with_content($1::uuid, $2::bytea)`,
        [documentId, Buffer.from('first-write')],
      )

      const {
        rows: [second],
      } = await client.query<{ id: string }>(
        `select id from app_public.create_document_with_content($1::uuid, $2::bytea)`,
        [documentId, Buffer.from('second-write')],
      )

      expect(second!.id).toBe(first!.id)

      const { rows: variants } = await client.query(
        `select data from app_public.document_variant where document_id = $1`,
        [documentId],
      )
      expect(variants).toHaveLength(1)
      expect(variants[0].data.toString()).toBe('first-write')
    }))

  test('document has created_at and updated_at timestamps', () =>
    withRootDb(async (client) => {
      const { rows } = await client.query(
        `insert into app_public.document default values
         returning created_at, updated_at`,
      )
      expect(rows[0].created_at).toBeInstanceOf(Date)
      expect(rows[0].updated_at).toBeInstanceOf(Date)
    }))

  test('a writer cannot delete a document directly', () =>
    withUser(async (client) => {
      const documentId = await createDocumentWithContent(client)
      await expect(
        client.query('delete from app_public.document where id = $1', [
          documentId,
        ]),
      ).rejects.toThrow(/permission denied/iu)
    }))

  test('anonymous user cannot read the document table', () =>
    withAnonymous(async (client) => {
      await expect(
        client.query('SELECT count(*)::int FROM app_public.document'),
      ).rejects.toThrow(/permission denied/iu)
    }))
})
