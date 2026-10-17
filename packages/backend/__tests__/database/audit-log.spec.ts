import { describe, expect, test } from 'vitest'

import {
  becomeOwner,
  becomeUser,
  withAnonymous,
  withRootDb,
  withUser,
} from '../helpers/pg-session.js'
import {
  becomePublisher,
  currentDraftId,
  simulateFailedPublish,
  submitAndApplyDraft,
} from '../helpers/publish.js'
import {
  addSyncedTreeNode,
  addTreeNode,
  createDocumentWithContent,
  primeDefaultVariantCache,
  readAuditEntries,
} from '../helpers/tree.js'

async function seedReadyDoc(
  client: import('pg').PoolClient,
  hash = 'h-content',
) {
  const documentId = await createDocumentWithContent(client, 'binary')
  await primeDefaultVariantCache(client, documentId, {
    metadata: { name: 'Test Doc', type: 'page' },
    hash,
  })
  return { id: documentId }
}

async function withPublisherDoc(
  body: (client: import('pg').PoolClient, doc: { id: string }) => Promise<void>,
) {
  return withRootDb(async (client) => {
    await becomeUser(
      client,
      'pub-user',
      'pub@test.com',
      'Publisher',
      'publisher',
    )
    const doc = await seedReadyDoc(client)
    await body(client, doc)
  })
}

async function readAuditAsOwner<T extends Record<string, unknown>>(
  client: import('pg').PoolClient,
  sql: string,
): Promise<T[]> {
  await client.query('reset all')
  await client.query('set role to rblocks_backend_owner')
  const { rows } = await client.query<T>(sql)
  return rows
}

describe('audit_log', () => {
  describe('draft tree edits do NOT write audit entries', () => {
    test('addTreeNode does not produce a page audit', () =>
      withUser(async (client) => {
        const node = await addTreeNode(client, null, 'draft-page')
        const rows = await readAuditEntries<{ action: string }>(
          client,
          `select al.action from app_public.audit_log al
           where al.entity_id = $1`,
          [node.id],
        )
        expect(rows).toHaveLength(0)
      }))

    test('add_symbol_node does not produce a symbol audit', () =>
      withUser(async (client) => {
        const {
          rows: [node],
        } = await client.query(
          `select * from app_public.add_symbol_node(null, 'nav', 'folder')`,
        )
        const rows = await readAuditEntries<{ action: string }>(
          client,
          `select al.action from app_public.audit_log al where al.entity_id = $1`,
          [node.id],
        )
        expect(rows).toHaveLength(0)
      }))
  })

  describe('publish-apply writes audit', () => {
    test('publish_document writes PUBLISH_APPLIED with its content change', () =>
      withPublisherDoc(async (client, doc) => {
        await client.query(`select app_public.publish_document($1)`, [doc.id])
        const rows = await readAuditAsOwner(
          client,
          `select al.action, al.entity_type, al.user_id,
                  apd.contributors, apd.op_count,
                  apd.applied_count, apd.affected_docs
           from app_public.audit_log al
           join app_public.audit_publish_detail apd on apd.audit_id = al.id
           where al.action = 'PUBLISH_APPLIED'
           order by al.created_at desc limit 1`,
        )
        expect(rows).toHaveLength(1)
        expect(rows[0]).toMatchObject({
          entity_type: 'publish',
          user_id: 'pub-user',
          contributors: ['pub-user'],
          op_count: 1,
          applied_count: 1,
          affected_docs: [doc.id],
        })
        const changes = await readAuditAsOwner(
          client,
          `select c.operation, c.document_id, c.variant_id, c.variant_name,
                  c.before_document_history_id, h.content, h.metadata
           from app_public.audit_publish_change c
           join app_public.document_publish_history h on h.id = c.after_document_history_id
           where c.variant_id = '${doc.id}'`,
        )
        expect(changes).toEqual([
          {
            operation: 'publish_content',
            document_id: doc.id,
            variant_id: doc.id,
            variant_name: 'Default',
            before_document_history_id: null,
            content: { root: [] },
            metadata: { name: 'Test Doc', type: 'page' },
          },
        ])
      }))

    test('a submitted publish records its tree changes', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        const node = await addTreeNode(client, null, 'about')
        const documentId = node.document_id!
        await primeDefaultVariantCache(client, documentId, { hash: 'about' })
        await becomeOwner(client)
        await becomePublisher(client)
        const added = await submitAndApplyDraft(client, { audit: true })
        await client.query(
          `select app_public.rename_tree_node_slug($1, 'about-us')`,
          [node.id],
        )
        const renamed = await submitAndApplyDraft(client, { audit: true })

        const rows = await readAuditAsOwner(
          client,
          `select publish_id, applied_count, affected_docs, tree_changes,
                  (select count(*)::int from app_public.audit_publish_change c where c.audit_id = apd.audit_id) as diffs
           from app_public.audit_publish_detail apd
           where publish_id in ('${added.publishId}', '${renamed.publishId}')
           order by publish_id`,
        )
        expect(rows).toMatchObject([
          {
            applied_count: 2,
            affected_docs: expect.arrayContaining([documentId, node.id]),
            tree_changes: { add: [{ targetId: node.id, tree: 'document' }] },
            diffs: 1,
          },
          {
            applied_count: 1,
            affected_docs: [node.id],
            tree_changes: {
              add: [],
              renameSlug: [
                { targetId: node.id, tree: 'document', newSlug: 'about-us' },
              ],
            },
            diffs: 0,
          },
        ])
      }))

    test('labels the changes of a symbol the publish deleted', () =>
      withRootDb(async (client) => {
        await becomePublisher(client)
        const { rows } = await client.query<{
          id: string
          document_id: string
        }>(
          `select id, document_id from app_public.create_symbol_with_document(uuidv7(), 'data'::bytea, 'Header', 'header')`,
        )
        const symbol = rows[0]!
        await primeDefaultVariantCache(client, symbol.document_id, {
          metadata: { name: 'Header', type: 'symbol' },
          hash: 'h1',
        })
        await submitAndApplyDraft(client)
        await client.query(`select app_public.delete_symbol_node($1)`, [
          symbol.id,
        ])
        await submitAndApplyDraft(client, { audit: true })

        const changes = await readAuditAsOwner(
          client,
          `select operation, label from app_public.audit_publish_change
           where document_id = '${symbol.document_id}'`,
        )
        expect(changes).toEqual([{ operation: 'unpublish', label: 'Header' }])
      }))

    test('a failed publish is audited as PUBLISH_FAILED', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        await addSyncedTreeNode(client, null, 'broken')
        const publishId = await currentDraftId(client)
        await simulateFailedPublish(client, publishId)
        await client.query(`select app_private.write_publish_audit($1)`, [
          publishId,
        ])

        const rows = await readAuditAsOwner(
          client,
          `select al.action, apd.failed_count from app_public.audit_log al
           join app_public.audit_publish_detail apd on apd.audit_id = al.id
           where apd.publish_id = '${publishId}'`,
        )
        expect(rows).toEqual([{ action: 'PUBLISH_FAILED', failed_count: 2 }])
      }))
  })

  describe('RLS', () => {
    test('admin can read audit log', () =>
      withRootDb(async (client) => {
        await becomeUser(
          client,
          'admin-user',
          'admin@test.com',
          'Admin',
          'admin',
        )

        const { rows } = await client.query(
          `select count(*) from app_public.audit_log`,
        )
        expect(rows[0].count).toBeDefined()
      }))

    test('regular user cannot read audit log', () =>
      withUser(async (client) => {
        const { rows } = await client.query(
          `select count(*)::int from app_public.audit_log`,
        )
        expect(rows[0].count).toBe(0)
      }))

    test('anonymous cannot read audit log', () =>
      withAnonymous(async (client) => {
        await expect(
          client.query(`select count(*)::int from app_public.audit_log`),
        ).rejects.toThrow('permission denied')
      }))
  })
})
