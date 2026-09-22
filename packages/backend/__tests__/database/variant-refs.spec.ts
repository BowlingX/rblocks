import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import {
  baselineVariantId,
  currentDraftId,
  withPublisher,
} from '../helpers/publish.js'
import { makePage, makeSymbol } from '../helpers/restore.js'
import { primeDefaultVariantCache } from '../helpers/tree.js'

async function refFlags(client: PoolClient, variantId: string) {
  const { rows } = await client.query<{
    kind: string
    document_id: string
    in_draft: boolean
    in_published: boolean
  }>(
    `select kind, document_id, in_draft, in_published
     from app_public.document_variant_ref where variant_id = $1`,
    [variantId],
  )
  return rows
}

describe('document_variant_ref', () => {
  test('publish freezes the references, a store keeps them and restore writes them back', () =>
    withPublisher(async (client) => {
      const { documentId } = await makePage(client, 'refs-page', 'R')
      const symbol = await makeSymbol(client, 'refs-symbol')
      const variantId = await baselineVariantId(client, documentId)
      await primeDefaultVariantCache(client, documentId, {
        symbolRefs: [symbol.documentId],
      })

      await client.query(
        `select app_private.apply_publish_content(id)
         from app_private.list_pending_publish_ops($1)
         where operation = 'publish_content' and target_id = $2`,
        [await currentDraftId(client), variantId],
      )

      const published = {
        kind: 'symbol',
        document_id: symbol.documentId,
        in_draft: true,
        in_published: true,
      }
      expect(await refFlags(client, variantId)).toEqual([published])

      const { rows: history } = await client.query<{
        id: string
        ref_kinds: string
        ref_ids: string[]
      }>(
        `select id, ref_kinds::text, ref_ids from app_public.document_publish_history
         where variant_id = $1 and action = 'publish'`,
        [variantId],
      )
      expect(history).toMatchObject([
        { ref_kinds: '{symbol}', ref_ids: [symbol.documentId] },
      ])

      await client.query(
        `select app_private.sync_variant_refs($1, '{}', '{}')`,
        [variantId],
      )
      expect(await refFlags(client, variantId)).toEqual([
        { ...published, in_draft: false },
      ])

      await client.query(`select app_public.restore_document_content($1)`, [
        history[0]!.id,
      ])
      expect(await refFlags(client, variantId)).toEqual([published])
    }))

  test('a new variant starts with the draft references of the baseline', () =>
    withPublisher(async (client) => {
      const { documentId } = await makePage(client, 'refs-variant', 'V')
      const symbol = await makeSymbol(client, 'refs-variant-symbol')
      await primeDefaultVariantCache(client, documentId, {
        symbolRefs: [symbol.documentId],
      })

      const {
        rows: [variant],
      } = await client.query<{ id: string }>(
        `select id from app_public.create_document_variant($1, 'Campaign')`,
        [documentId],
      )

      expect(await refFlags(client, variant!.id)).toEqual([
        {
          kind: 'symbol',
          document_id: symbol.documentId,
          in_draft: true,
          in_published: false,
        },
      ])
    }))

  test('a document created from a template starts with the draft references of the template', () =>
    withPublisher(async (client) => {
      const template = await makePage(client, 'refs-template', 'T')
      const symbol = await makeSymbol(client, 'refs-template-symbol')
      await primeDefaultVariantCache(client, template.documentId, {
        symbolRefs: [symbol.documentId],
      })

      const {
        rows: [created],
      } = await client.query<{ id: string }>(
        `select document_id as id from app_public.create_document_from_template(uuidv7(), $1)`,
        [template.documentId],
      )

      expect(await refFlags(client, created!.id)).toEqual([
        {
          kind: 'symbol',
          document_id: symbol.documentId,
          in_draft: true,
          in_published: false,
        },
      ])
    }))
})
