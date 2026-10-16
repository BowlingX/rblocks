import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'

import { expectPgError } from '../helpers/admin.js'
import { withUser } from '../helpers/pg-session.js'
import {
  createDocumentWithContent,
  primeDefaultVariantCache,
} from '../helpers/tree.js'

test('create_page_with_document seeds from a template and takes its page type', () =>
  withUser(async (client) => {
    const templateId = await createDocumentWithContent(client, 'template')
    await primeDefaultVariantCache(client, templateId, {
      metadata: { type: 'landingPage' },
    })
    const id = randomUUID()

    const { rows } = await client.query(
      `select document_id, type from app_public.create_page_with_document(
         $1::uuid, 'landing', 'Page', 'a0', p_template_id => $2::uuid
       )`,
      [id, templateId],
    )

    expect(rows[0]).toEqual({ document_id: id, type: 'landingPage' })
  }))

test.each([
  [
    'page',
    `select app_public.create_page_with_document($1::uuid, 'taken', 'Page', 'a0', p_data => $2::bytea)`,
  ],
  [
    'template',
    `select app_public.create_template_with_document($1::uuid, $2::bytea, 'taken', 'Template', 'a0')`,
  ],
])(
  'create_%s_with_document leaves no document behind when the slug is taken',
  (_kind, create) =>
    withUser(async (client) => {
      const content = Buffer.from('content')
      await client.query(create, [randomUUID(), content])
      const id = randomUUID()

      await expectPgError(client, create, [id, content], '23505')

      const { rows } = await client.query(
        `select 1 from app_public.document where id = $1`,
        [id],
      )
      expect(rows).toHaveLength(0)
    }),
)
