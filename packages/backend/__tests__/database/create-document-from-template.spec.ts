import { describe, expect, test } from 'vitest'

import { withAnonymous, withUser } from '../helpers/pg-session.js'
import {
  createDocumentWithContent,
  primeDefaultVariantCache,
} from '../helpers/tree.js'

async function freshId(client: Parameters<typeof primeDefaultVariantCache>[0]) {
  return (await client.query<{ id: string }>(`select uuidv7() as id`)).rows[0]!
    .id
}

describe('app_public.create_document_from_template', () => {
  test('copies the template baseline content and draft meta and returns the template type', () =>
    withUser(async (client) => {
      const templateId = await createDocumentWithContent(
        client,
        'template-data',
      )
      await primeDefaultVariantCache(client, templateId, {
        metadata: { type: 'landingPage' },
      })

      const newId = await freshId(client)
      const { rows } = await client.query<{
        document_id: string
        type: string | null
      }>(
        `select document_id, type
         from app_public.create_document_from_template($1::uuid, $2::uuid)`,
        [newId, templateId],
      )

      expect(rows[0]!.document_id).toBe(newId)
      expect(rows[0]!.type).toBe('landingPage')

      const { rows: variant } = await client.query<{
        data: Buffer
        current_metadata: unknown
      }>(
        `select data, current_metadata from app_public.document_variant
         where id = app_private.baseline_variant_id($1)`,
        [newId],
      )
      expect(variant[0]!.data.toString()).toBe('template-data')
      expect(variant[0]!.current_metadata).toEqual({ type: 'landingPage' })
    }))

  test('returns a null type when the template has no stored metadata', () =>
    withUser(async (client) => {
      const templateId = await createDocumentWithContent(
        client,
        'template-data',
      )
      const newId = await freshId(client)

      const { rows } = await client.query<{ type: string | null }>(
        `select type
         from app_public.create_document_from_template($1::uuid, $2::uuid)`,
        [newId, templateId],
      )
      expect(rows[0]!.type).toBeNull()
    }))

  test('raises when the template does not exist', () =>
    withUser(async (client) => {
      const newId = await freshId(client)
      const missingId = await freshId(client)

      await expect(
        client.query(
          `select app_public.create_document_from_template($1::uuid, $2::uuid)`,
          [newId, missingId],
        ),
      ).rejects.toThrow(/not found/iu)
    }))

  test('anonymous user cannot create a document from a template', () =>
    withAnonymous(async (client) => {
      await expect(
        client.query(
          `select app_public.create_document_from_template(
             '00000000-0000-0000-0000-000000000001'::uuid,
             '00000000-0000-0000-0000-000000000002'::uuid
           )`,
        ),
      ).rejects.toThrow(/permission denied/iu)
    }))
})
