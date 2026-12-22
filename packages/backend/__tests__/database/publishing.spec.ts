import type { PoolClient } from 'pg'

import { randomUUID } from 'node:crypto'
import { describe, expect, test, vi } from 'vitest'

import {
  asOwner,
  becomeUser,
  openOwnerClient,
  openTestClient,
  withRootDb,
  withUser,
} from '../helpers/pg-session.js'
import {
  currentDraftId,
  unpublishVariantSync,
  withPublisher,
} from '../helpers/publish.js'
import {
  addTreeFolder,
  addTreeNode,
  createDocumentWithContent,
  primeDefaultVariantCache,
} from '../helpers/tree.js'

interface SeededDoc {
  id: string
  variantId: string
}

async function seedReadyDoc(
  client: PoolClient,
  data = 'content',
): Promise<SeededDoc> {
  const documentId = await createDocumentWithContent(client, data)
  await primeDefaultVariantCache(client, documentId, { hash: `hash-${data}` })
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.document_variant where id = app_private.baseline_variant_id($1)`,
    [documentId],
  )
  return { id: documentId, variantId: rows[0]!.id }
}

async function readVariant(client: PoolClient, documentId: string) {
  const { rows } = await client.query(
    `select * from app_public.document_variant
     where id = app_private.baseline_variant_id($1)`,
    [documentId],
  )
  return rows[0]!
}

async function publishAndReadVariant(client: PoolClient, doc: SeededDoc) {
  await client.query(`select * from app_public.publish_document($1)`, [doc.id])
  return readVariant(client, doc.id)
}

/**
 * Seeds a doc, force-flips its default variant's status to 'published' (so
 * the auto-update trigger can observe further mutations), then leaves the
 * session as the publisher role. Used by status auto-update trigger tests.
 */
async function seedPublishedDocAsPublisher(client: PoolClient) {
  await becomeUser(client, 'pub-user', 'pub@test.com', 'Publisher', 'publisher')
  const doc = await seedReadyDoc(client)
  await asOwner(client, () =>
    client.query(
      `update app_public.document_variant set status = 'published' where id = $1`,
      [doc.variantId],
    ),
  )
  return doc
}

describe('publishing', () => {
  describe('publish_document', () => {
    test('publisher can publish a document', () =>
      withPublisher(async (client) => {
        const doc = await seedReadyDoc(client)
        const variant = await publishAndReadVariant(client, doc)

        expect(variant.status).toBe('published')
        expect(variant.published_by).toBe('pub-user')
        expect(variant.published_data).toEqual({ root: [] })
      }))

    test('admin can publish a document', () =>
      withRootDb(async (client) => {
        await becomeUser(
          client,
          'admin-user',
          'admin@test.com',
          'Admin',
          'admin',
        )

        const doc = await seedReadyDoc(client)
        const variant = await publishAndReadVariant(client, doc)

        expect(variant.status).toBe('published')
      }))

    test('publishes unpublished ancestor folders top-down', () =>
      withPublisher(async (client) => {
        const outer = await addTreeFolder(client, null, 'Outer', 'a3')
        const inner = await addTreeFolder(client, outer.id, 'Inner', 'a1')
        const doc = await seedReadyDoc(client)
        const page = await addTreeNode(client, inner.id, 'nested', 'a2', doc.id)
        await client.query(`select * from app_public.publish_document($1)`, [
          doc.id,
        ])

        const { rows } = await client.query<{
          id: string
          path: string
          sort_path: string
        }>(
          `select id, path::text, sort_path from app_public.published_tree
           where id = any($1) order by nlevel(path)`,
          [[outer.id, inner.id, page.id]],
        )
        const label = (id: string) => id.replaceAll('-', '_')
        expect(rows).toEqual([
          { id: outer.id, path: label(outer.id), sort_path: 'a3' },
          {
            id: inner.id,
            path: `${label(outer.id)}.${label(inner.id)}`,
            sort_path: 'a3/a1',
          },
          {
            id: page.id,
            path: `${label(outer.id)}.${label(inner.id)}.${label(page.id)}`,
            sort_path: 'a3/a1/a2',
          },
        ])
      }))

    test('refuses a variant of another document', () =>
      withPublisher(async (client) => {
        const doc = await seedReadyDoc(client)
        const other = await seedReadyDoc(client)
        const { id: otherVariant } = await readVariant(client, other.id)
        await expect(
          client.query(`select * from app_public.publish_document($1, $2)`, [
            doc.id,
            otherVariant,
          ]),
        ).rejects.toThrow('does not belong to document')
      }))

    test('regular user cannot publish', () =>
      withUser(async (client) => {
        const doc = await seedReadyDoc(client)
        await expect(
          client.query(`select * from app_public.publish_document($1)`, [
            doc.id,
          ]),
        ).rejects.toThrow('Permission denied')
      }))

    test('creates publish history record synchronously', () =>
      withPublisher(async (client) => {
        const doc = await seedReadyDoc(client)
        await client.query(`select * from app_public.publish_document($1)`, [
          doc.id,
        ])

        const { rows } = await client.query(
          `select * from app_public.document_publish_history where document_id = $1`,
          [doc.id],
        )

        expect(rows).toHaveLength(1)
        expect(rows[0].action).toBe('publish')
        expect(rows[0].published_by).toBe('pub-user')
        expect(rows[0].content).toEqual({ root: [] })
      }))

    test('publishing twice appends a second history row', () =>
      withPublisher(async (client) => {
        const doc = await seedReadyDoc(client)
        await client.query(`select app_public.publish_document($1)`, [doc.id])
        await client.query(`select app_public.publish_document($1)`, [doc.id])

        const { rows } = await client.query(
          `select count(*)::int as n from app_public.document_publish_history
           where document_id = $1 and action = 'publish'`,
          [doc.id],
        )
        expect(rows[0].n).toBe(2)
      }))

    test('rolls back the whole transaction when apply_publish_content fails', () =>
      withPublisher(async (client) => {
        const documentId = await createDocumentWithContent(client, 'seed')
        // Deliberately skip primeDefaultVariantCache: current_content stays
        // null so apply_publish_content raises.

        // SAVEPOINT lets us inspect post-state from the same outer txn:
        // without it the raise aborts the txn and every later read errors
        // with `current transaction is aborted`.
        await client.query('savepoint before_publish')
        await expect(
          client.query(`select app_public.publish_document($1)`, [documentId]),
        ).rejects.toThrow(/never synced/u)
        await client.query('rollback to savepoint before_publish')

        const variant = await readVariant(client, documentId)
        expect(variant.status).toBe('draft')
        expect(variant.published_data).toBeNull()

        const { rows: pubs } = await client.query(
          `select id from app_public.publish where created_by = 'pub-user'`,
        )
        expect(pubs).toHaveLength(0)

        const { rows: history } = await client.query(
          `select id from app_public.document_publish_history
           where document_id = $1`,
          [documentId],
        )
        expect(history).toHaveLength(0)
      }))
  })

  describe('publish RLS', () => {
    test("plain 'user' role sees the shared publish queue", () =>
      withRootDb(async (client) => {
        // Seed a publish + op as publisher.
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )
        const doc = await seedReadyDoc(client)
        await client.query(`select app_public.publish_document($1)`, [doc.id])

        // Reset to owner before the second becomeUser so the INSERT into
        // app_auth.user (which DB_ROLE_USER lacks insert grants for) can run.
        await client.query('reset role')
        await becomeUser(client, 'plain-user', 'u@test.com', 'U', 'user')
        const { rows: publishes } = await client.query(
          `select id from app_public.publish`,
        )
        expect(publishes.length).toBeGreaterThan(0)
        const { rows: ops } = await client.query(
          `select id from app_public.publish_operation`,
        )
        expect(ops.length).toBeGreaterThan(0)
      }))

    test('writer edits enqueue ops the writer can read; submit stays publisher-only', () =>
      withUser(async (client) => {
        const node = await addTreeNode(client, null, 'writer-page')
        await client.query(
          `update app_public.document_variant
           set data = $1, content_hash = 'writer-edit-hash'
           where id = app_private.baseline_variant_id($2)`,
          [Buffer.from('writer-edit'), node.document_id],
        )

        const publishId = await currentDraftId(client)
        const { rows: publishes } = await client.query(
          `select id, status from app_public.publish where id = $1`,
          [publishId],
        )
        expect(publishes[0]).toMatchObject({ status: 'draft' })

        const { rows: ops } = await client.query(
          `select operation, status from app_public.publish_operation
           where publish_id = $1
           order by created_at`,
          [publishId],
        )
        expect(ops).toEqual(
          expect.arrayContaining([
            { operation: 'add', status: 'pending' },
            { operation: 'publish_content', status: 'pending' },
          ]),
        )

        await expect(
          client.query(`select app_public.submit_publish($1)`, [publishId]),
        ).rejects.toMatchObject({ code: '42501' })
      }))

    test('publisher role can see publishes + operations', () =>
      withPublisher(async (client) => {
        const doc = await seedReadyDoc(client)
        await client.query(`select app_public.publish_document($1)`, [doc.id])

        const { rows: publishes } = await client.query(
          `select id from app_public.publish`,
        )
        expect(publishes.length).toBeGreaterThan(0)
        const { rows: ops } = await client.query(
          `select id from app_public.publish_operation`,
        )
        expect(ops.length).toBeGreaterThan(0)
      }))
  })

  describe('unpublish via queue_variant_unpublish', () => {
    test('clears published data and resets status', () =>
      withPublisher(async (client) => {
        const doc = await seedReadyDoc(client)
        await client.query(`select app_public.publish_document($1)`, [doc.id])

        await unpublishVariantSync(client, doc.variantId)
        const variant = await readVariant(client, doc.id)

        expect(variant.status).toBe('draft')
        expect(variant.published_data).toBeNull()
        expect(variant.published_metadata).toBeNull()
        expect(variant.published_at).toBeNull()
      }))
  })

  describe('variant status auto-update trigger', () => {
    test('sets status to changed when content_hash changes after publish', () =>
      withRootDb(async (client) => {
        const doc = await seedPublishedDocAsPublisher(client)
        const {
          rows: [updated],
        } = await client.query(
          `update app_public.document_variant
           set data = $1, content_hash = 'new-hash'
           where id = $2 returning *`,
          [Buffer.from('modified'), doc.variantId],
        )
        expect(updated.status).toBe('changed')
      }))

    test('binary-only data change does NOT flip status (hash unchanged)', () =>
      withRootDb(async (client) => {
        const doc = await seedPublishedDocAsPublisher(client)
        const {
          rows: [updated],
        } = await client.query(
          `update app_public.document_variant set data = $1
           where id = $2 returning *`,
          [Buffer.from('re-sync-no-real-change'), doc.variantId],
        )

        expect(updated.status).toBe('published')
      }))
  })
})

test('parallel first edits share one draft publish', async () => {
  await using owner = await openOwnerClient()
  await using first = await openTestClient()
  await using second = await openTestClient()
  const committedDrafts = await owner.client.query(
    `select id from app_public.publish where status = 'draft'`,
  )
  expect(committedDrafts.rows).toEqual([])
  let draftId: string | undefined
  const author = `race-${randomUUID()}`
  try {
    const draftOf = async (client: PoolClient) => {
      const { rows } = await client.query<{ id: string }>(
        'select app_private.get_or_create_current_publish() as id',
      )
      return rows[0]!.id
    }
    await first.client.query('begin')
    await becomeUser(first.client, author, `${author}@example.com`)
    draftId = await draftOf(first.client)

    await second.client.query('begin')
    await becomeUser(
      second.client,
      `race-${randomUUID()}`,
      'second@example.com',
    )
    const { rows } = await second.client.query<{ pid: number }>(
      'select pg_backend_pid() as pid',
    )
    const joined = draftOf(second.client)
    await vi.waitFor(async () => {
      const waiting = await owner.client.query(
        `select 1 from pg_stat_activity where pid = $1 and wait_event_type = 'Lock'`,
        [rows[0]!.pid],
      )
      expect(waiting.rowCount).toBe(1)
    })
    await first.client.query('commit')

    expect(await joined).toBe(draftId)
    await second.client.query('rollback')
  } finally {
    if (draftId) {
      await owner.client.query('delete from app_public.publish where id = $1', [
        draftId,
      ])
    }
    await owner.client.query('delete from app_auth."user" where id = $1', [
      author,
    ])
  }
})
