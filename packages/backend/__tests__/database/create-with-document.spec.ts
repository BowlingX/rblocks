import { describe, expect, test } from 'vitest'

import { withUser } from '../helpers/pg-session.js'
import {
  createDocumentWithContent,
  primeDefaultVariantCache,
} from '../helpers/tree.js'

type Client = Parameters<typeof primeDefaultVariantCache>[0]

async function freshId(client: Client) {
  return (await client.query<{ id: string }>(`select uuidv7() as id`)).rows[0]!
    .id
}

async function documentExists(client: Client, id: string) {
  const { rows } = await client.query(
    `select 1 from app_public.document where id = $1`,
    [id],
  )
  return rows.length > 0
}

function createPage(
  client: Client,
  id: string,
  slug: string,
  template?: string,
) {
  return client.query<{ document_id: string; type: string | null }>(
    `select document_id, type from app_public.create_page_with_document(
       $1::uuid, $2::text, 'Page', 'a0', null, $3::bytea, null, $4::uuid
     )`,
    [id, slug, template ? null : Buffer.from('page'), template ?? null],
  )
}

describe('app_public.create_page_with_document', () => {
  test('seeds from a template and takes its page type', () =>
    withUser(async (client) => {
      const templateId = await createDocumentWithContent(client, 'template')
      await primeDefaultVariantCache(client, templateId, {
        metadata: { type: 'landingPage' },
      })
      const id = await freshId(client)

      const { rows } = await createPage(client, id, 'landing', templateId)

      expect(rows[0]).toEqual({ document_id: id, type: 'landingPage' })
    }))

  test('leaves no document behind when the slug is taken', () =>
    withUser(async (client) => {
      await createPage(client, await freshId(client), 'taken')
      const id = await freshId(client)

      await client.query('savepoint conflict')
      await expect(createPage(client, id, 'taken')).rejects.toThrow(
        'duplicate key',
      )
      await client.query('rollback to savepoint conflict')

      expect(await documentExists(client, id)).toBe(false)
    }))
})

describe('app_public.create_template_with_document', () => {
  test('leaves no document behind when the slug is taken', () =>
    withUser(async (client) => {
      const createTemplate = (id: string) =>
        client.query(
          `select app_public.create_template_with_document(
             $1::uuid, $2::bytea, 'taken', 'Template', 'a0'
           )`,
          [id, Buffer.from('template')],
        )
      await createTemplate(await freshId(client))
      const id = await freshId(client)

      await client.query('savepoint conflict')
      await expect(createTemplate(id)).rejects.toThrow('duplicate key')
      await client.query('rollback to savepoint conflict')

      expect(await documentExists(client, id)).toBe(false)
    }))
})
