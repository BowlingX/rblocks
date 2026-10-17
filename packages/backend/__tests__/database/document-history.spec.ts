import { describe, expect, test } from 'vitest'

import { becomeOwner, becomeUser, withRootDb } from '../helpers/pg-session.js'
import { becomePublisher, submitAndApplyDraft } from '../helpers/publish.js'
import {
  addTreeNode,
  createSyncedVariant,
  primeDefaultVariantCache,
} from '../helpers/tree.js'

describe('document publish history', () => {
  test('previous points at the publish entry before this one of the same variant', () =>
    withRootDb(async (client) => {
      await becomeUser(client)
      const node = await addTreeNode(client, null, 'versioned')
      const documentId = node.document_id!
      await primeDefaultVariantCache(client, documentId, { hash: 'v1' })
      await becomeOwner(client)
      await becomePublisher(client)
      await submitAndApplyDraft(client)
      await primeDefaultVariantCache(client, documentId, { hash: 'v2' })
      await submitAndApplyDraft(client)

      const { rows } = await client.query<{
        id: string
        previous_id: string | null
      }>(
        `select h.id, (app_public.document_publish_history_previous(h)).id as previous_id
         from app_public.document_publish_history h
         where h.document_id = $1 and h.action = 'publish'
         order by h.created_at desc, h.id desc`,
        [documentId],
      )
      expect(rows).toHaveLength(2)
      expect(rows[0]!.previous_id).toBe(rows[1]!.id)
      expect(rows[1]!.previous_id).toBeNull()
    }))

  test('an entry outlives the user who submitted its publish', () =>
    withRootDb(async (client) => {
      await becomeUser(client)
      const node = await addTreeNode(client, null, 'outlived')
      const documentId = node.document_id!
      await primeDefaultVariantCache(client, documentId, { hash: 'v1' })
      await becomeOwner(client)
      await becomePublisher(client)
      await submitAndApplyDraft(client)
      await becomeOwner(client)
      await client.query(`delete from app_auth."user" where id = 'pub-user'`)

      const { rows } = await client.query(
        `select published_by from app_public.document_publish_history where document_id = $1`,
        [documentId],
      )
      expect(rows).toEqual([{ published_by: null }])
    }))

  test('an entry names the editor of the change and the submitter of the publish', () =>
    withRootDb(async (client) => {
      await becomeUser(client)
      const node = await addTreeNode(client, null, 'attributed')
      const documentId = node.document_id!
      await primeDefaultVariantCache(client, documentId, { hash: 'v1' })
      await becomeOwner(client)
      await becomeUser(client, 'editor-two', 'two@test.com', 'Editor Two')
      const summerId = await createSyncedVariant(client, documentId, 'Summer')
      await becomeOwner(client)
      await becomePublisher(client)
      await submitAndApplyDraft(client)

      const { rows } = await client.query<{
        variant_id: string
        created_by: string
        published_by: string
        variant_published_by: string
      }>(
        `select h.variant_id, h.created_by, h.published_by, v.published_by as variant_published_by
         from app_public.document_publish_history h
         join app_public.document_variant v on v.id = h.variant_id
         where h.document_id = $1
         order by h.variant_id = $2`,
        [documentId, summerId],
      )
      expect(rows).toEqual([
        {
          variant_id: documentId,
          created_by: 'test-user-id-000',
          published_by: 'pub-user',
          variant_published_by: 'pub-user',
        },
        {
          variant_id: summerId,
          created_by: 'editor-two',
          published_by: 'pub-user',
          variant_published_by: 'pub-user',
        },
      ])
    }))
})
