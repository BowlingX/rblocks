import type { Pool, PoolClient } from 'pg'

import { makeYDoc } from '@rblocks/core/yjs'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import * as Y from 'yjs'

import { config } from '#config.js'
import { storeDocumentState } from '#hocuspocus/persistence.js'
import { permissionsForRole } from '#lib/permissions.js'
import { applyPublish } from '#worker/tasks/apply-publish.js'

import { becomeOwner, openTestClient } from '../helpers/pg-session.js'
import {
  createDocumentWithContent,
  primeDefaultVariantCache,
} from '../helpers/tree.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

const TEST_USER_ID = 'apply-publish-user'

const cleanup: { table: string; id: string }[] = []
function track(table: string, id: string) {
  cleanup.push({ table, id })
}

beforeAll(async () => {
  const pool = getDbPool()
  await pool.query(
    `insert into app_auth."user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
     values ($1, $2, $3, true, 'publisher', now(), now())
     on conflict (id) do update set role = 'publisher'`,
    [TEST_USER_ID, 'Apply Publish User', `${TEST_USER_ID}@test.com`],
  )
})

afterAll(async () => {
  const reversed = cleanup.toReversed()
  await using handle = await openTestClient()
  const { client } = handle
  await becomeOwner(client)
  for (const { table, id } of reversed) {
    await client.query(`delete from app_public.${table} where id = $1`, [id])
  }
  await client.query(`delete from app_auth."user" where id = $1`, [
    TEST_USER_ID,
  ])
})

function buildYdocBinary(slug: string, name?: string): Buffer {
  using ydoc = makeYDoc()
  const meta = ydoc.getMap('meta')
  meta.set('slug', slug)
  if (name) meta.set('name', name)
  return Buffer.from(Y.encodeStateAsUpdate(ydoc))
}

async function insertReadyDocument(
  client: PoolClient,
  slug: string,
  name?: string,
): Promise<string> {
  const meta: Record<string, string> = { slug }
  if (name) meta['name'] = name
  const documentId = await createDocumentWithContent(
    client,
    buildYdocBinary(slug, name),
  )
  await primeDefaultVariantCache(client, documentId, {
    metadata: meta,
    hash: `hash-${slug}`,
  })
  return documentId
}

async function asPublisher(client: PoolClient) {
  await client.query(
    `select set_config('role', $1, false),
            set_config('jwt.claims.user_id', $2, false),
            set_config('jwt.claims.role', 'publisher', false),
            set_config('jwt.claims.permissions', $3, false)`,
    [
      config.DB_ROLE_USER,
      TEST_USER_ID,
      permissionsForRole('publisher').join(' '),
    ],
  )
}

async function countAuditRowsForPublish(
  client: PoolClient,
  publishId: string,
): Promise<number> {
  await becomeOwner(client)
  const { rows } = await client.query<{ n: number }>(
    `select count(*)::int as n from app_public.audit_publish_detail
     where publish_id = $1`,
    [publishId],
  )
  return rows[0]!.n
}

async function fetchLatestPublishHistory(
  client: PoolClient,
  docId: string,
): Promise<{ content: unknown; metadata: unknown; data: Buffer }> {
  const { rows } = await client.query<{
    content: unknown
    metadata: unknown
    data: Buffer
  }>(
    `select content, metadata, data from app_public.document_publish_history
     where document_id = $1 and action = 'publish'
     order by created_at desc limit 1`,
    [docId],
  )
  return rows[0]!
}

/**
 * Seeds a publishable document: cache-primed Yjs doc + tree row + queued
 * publish_content op. Tracks all three for afterAll cleanup.
 */
async function seedPublishableDoc(
  client: PoolClient,
  slug: string,
  name: string,
): Promise<{ docId: string; treeRowId: string; draftId: string }> {
  const docId = await insertReadyDocument(client, slug, name)
  track('document', docId)
  const treeRowId = (
    await client.query<{ id: string }>(
      `select id from app_public.add_tree_node(null, $1, $2, 'a0', $3, null, 'document')`,
      [slug, docId, name],
    )
  ).rows[0]!.id
  track('document_tree', treeRowId)
  await client.query(`select app_public.queue_publish_content($1)`, [docId])
  const {
    rows: [draft],
  } = await client.query<{ id: string }>(
    `select * from app_public.current_draft_publish()`,
  )
  track('publish', draft!.id)
  return { docId, treeRowId, draftId: draft!.id }
}

/** A pool on which writing references fails inside the transaction, as a deadlock would. */
const failingRefs = (pool: Pool) =>
  ({
    connect: async () => {
      const client = await pool.connect()
      return {
        query: (text: string, values?: unknown[]) =>
          text.includes('sync_variant_refs')
            ? client.query('select 1/0')
            : client.query(text, values),
        release: () => client.release(),
      }
    },
  }) as unknown as Pool

describe('applyPublish worker', () => {
  test('publishes the references a store could not write', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    const { client } = handle
    await asPublisher(client)
    const { docId, draftId } = await seedPublishableDoc(
      client,
      'stale-refs',
      'Stale refs',
    )
    await becomeOwner(client)
    const { rows } = await client.query<{ id: string; variant: string }>(
      `insert into app_public.asset (id, storage_key, content_type, category, original_filename)
       values (gen_random_uuid(), 'test/stale-refs.png', 'image/png', 'image', 'ref.png')
       returning id, app_private.baseline_variant_id($1) as variant`,
      [docId],
    )
    const { id: assetId, variant } = rows[0]!
    track('asset', assetId)
    const published = async () => {
      const refs = await client.query<{ asset_id: string }>(
        `select asset_id from app_public.content_ref where variant_id = $1 and in_published`,
        [variant],
      )
      return refs.rows.map((row) => row.asset_id)
    }

    using ydoc = makeYDoc()
    ydoc
      .getMap('meta')
      .set('fields', { image: { $asset: true, id: assetId, kind: 'image' } })
    await storeDocumentState(
      failingRefs(pool),
      variant,
      Buffer.from(Y.encodeStateAsUpdate(ydoc)),
      {
        userId: TEST_USER_ID,
        email: `${TEST_USER_ID}@test.com`,
        name: 'Apply Publish User',
        role: 'publisher',
        permissions: ['content_read', 'content_write'],
        clientId: null,
      },
    )
    await asPublisher(client)
    await client.query(`select app_public.submit_publish($1)`, [draftId])
    await applyPublish({ publishId: draftId }, buildPoolHelpers(pool))

    await becomeOwner(client)
    expect(await published()).toEqual([assetId])
    const { rowCount } = await client.query(
      `select from app_private.stale_variant_refs where variant_id = $1`,
      [variant],
    )
    expect(rowCount).toBe(0)
  })

  test('end-to-end: tree-add + publish_content → mirror + published_data', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    const { client } = handle
    await asPublisher(client)

    const docId = await insertReadyDocument(client, 'hero', 'Hero Page')
    track('document', docId)

    const treeRowId = (
      await client.query<{ id: string }>(
        `select id from app_public.add_tree_node(null, 'hero', $1, 'a0', $2, null, 'document')`,
        [docId, 'Hero Page'],
      )
    ).rows[0]!.id
    track('document_tree', treeRowId)

    await client.query(`select app_public.queue_publish_content($1)`, [docId])

    const {
      rows: [draft],
    } = await client.query(`select * from app_public.current_draft_publish()`)
    const publishId = draft.id as string
    track('publish', publishId)

    await client.query(
      `select app_public.submit_publish($1, 'first publish')`,
      [publishId],
    )

    await applyPublish({ publishId }, buildPoolHelpers(pool))

    const {
      rows: [publishRow],
    } = await client.query(
      `select status, error_reason from app_public.publish where id = $1`,
      [publishId],
    )
    expect(publishRow.status).toBe('applied')
    expect(publishRow.error_reason).toBeNull()

    const { rows: ops } = await client.query(
      `select operation, status from app_public.publish_operation
       where publish_id = $1`,
      [publishId],
    )
    for (const op of ops) {
      expect(op.status).toBe('applied')
    }

    const {
      rows: [doc],
    } = await client.query(
      `select status, published_data, published_metadata
       from app_public.document_variant
       where id = app_private.baseline_variant_id($1)`,
      [docId],
    )
    expect(doc.status).toBe('published')
    expect(doc.published_data).not.toBeNull()
    expect(doc.published_metadata).toMatchObject({
      slug: 'hero',
      name: 'Hero Page',
    })

    const { rows: history } = await client.query(
      `select metadata from app_public.document_publish_history
       where document_id = $1`,
      [docId],
    )
    expect(history).toHaveLength(1)
    expect(history[0].metadata).toMatchObject({
      slug: 'hero',
      name: 'Hero Page',
    })

    const {
      rows: [pubTree],
    } = await client.query(
      `select slug, slug_path from app_public.published_tree where id = $1`,
      [treeRowId],
    )
    expect(pubTree.slug).toBe('hero')
    expect(pubTree.slug_path).toBe('hero')
  })

  test('applies more content operations than fit one chunk', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    const { client } = handle
    await asPublisher(client)
    const docIds: string[] = []
    let draftId = ''
    for (let i = 0; i < 60; i++) {
      const seeded = await seedPublishableDoc(
        client,
        `chunked-${i}`,
        `Chunked ${i}`,
      )
      docIds.push(seeded.docId)
      draftId = seeded.draftId
    }
    await client.query(`select app_public.submit_publish($1, 'chunked')`, [
      draftId,
    ])
    await applyPublish({ publishId: draftId }, buildPoolHelpers(pool))

    const { rows } = await client.query<{ status: string; n: number }>(
      `select status, count(*)::int as n from app_public.document_variant
       where document_id = any ($1) group by status`,
      [docIds],
    )
    expect(rows).toEqual([{ status: 'published', n: 60 }])
  })

  test('cross-publish conflict: delete then republish_content — delete wins, content op applies but URL is gone', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    const { client } = handle
    await asPublisher(client)

    const docId = await insertReadyDocument(client, 'doomed')
    track('document', docId)

    const treeRowId = (
      await client.query<{ id: string }>(
        `select id from app_public.add_tree_node(null, 'doomed', $1, 'a0', $2, null, 'document')`,
        [docId, 'Doomed'],
      )
    ).rows[0]!.id
    track('document_tree', treeRowId)

    await client.query(`select app_public.queue_publish_content($1)`, [docId])
    const {
      rows: [initial],
    } = await client.query(`select * from app_public.current_draft_publish()`)
    track('publish', initial.id)
    await client.query(`select app_public.submit_publish($1, 'initial')`, [
      initial.id,
    ])

    await applyPublish({ publishId: initial.id }, buildPoolHelpers(pool))

    await client.query(`select app_public.delete_tree_node($1)`, [treeRowId])
    const {
      rows: [delDraft],
    } = await client.query(`select * from app_public.current_draft_publish()`)
    track('publish', delDraft.id)
    await client.query(`select app_public.submit_publish($1, 'delete')`, [
      delDraft.id,
    ])

    await client.query(`select app_public.queue_publish_content($1)`, [docId])
    const {
      rows: [contentDraft],
    } = await client.query(`select * from app_public.current_draft_publish()`)
    track('publish', contentDraft.id)
    await client.query(`select app_public.submit_publish($1, 'republish')`, [
      contentDraft.id,
    ])

    await applyPublish({ publishId: delDraft.id }, buildPoolHelpers(pool))
    await applyPublish({ publishId: contentDraft.id }, buildPoolHelpers(pool))

    const {
      rows: [publishADel],
    } = await client.query(
      `select status from app_public.publish where id = $1`,
      [delDraft.id],
    )
    expect(publishADel.status).toBe('applied')

    const { rows: pubRows } = await client.query(
      `select id from app_public.published_tree where document_id = $1`,
      [docId],
    )
    expect(pubRows).toHaveLength(0)

    const {
      rows: [publishBContent],
    } = await client.query(
      `select status from app_public.publish where id = $1`,
      [contentDraft.id],
    )
    expect(['applied', 'failed']).toContain(publishBContent.status)
  })

  test('partial publish out-of-order (add new doc at a freed slug before its delete) fails safely, reschedules, then succeeds', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    const { client } = handle
    await asPublisher(client)

    // Publish doc A at slug "reuse".
    const docA = await insertReadyDocument(client, 'reuse-a', 'A at reuse')
    track('document', docA)
    const treeA = (
      await client.query<{ id: string }>(
        `select id from app_public.add_tree_node(null, 'reuse', $1, 'a0', $2, null, 'document')`,
        [docA, 'A at reuse'],
      )
    ).rows[0]!.id
    track('document_tree', treeA)
    await client.query(`select app_public.queue_publish_content($1)`, [docA])
    const {
      rows: [seed],
    } = await client.query(`select * from app_public.current_draft_publish()`)
    track('publish', seed.id)
    await client.query(`select app_public.submit_publish($1, 'seed A')`, [
      seed.id,
    ])
    await applyPublish({ publishId: seed.id }, buildPoolHelpers(pool))

    // Draft now holds: delete A + add a NEW doc B that reuses slug "reuse".
    await client.query(`select app_public.delete_tree_node($1)`, [treeA])
    const docB = await insertReadyDocument(client, 'reuse-b', 'B at reuse')
    track('document', docB)
    const treeB = (
      await client.query<{ id: string }>(
        `select id from app_public.add_tree_node(null, 'reuse', $1, 'a0', $2, null, 'document')`,
        [docB, 'B at reuse'],
      )
    ).rows[0]!.id
    track('document_tree', treeB)

    const {
      rows: [draft],
    } = await client.query(`select * from app_public.current_draft_publish()`)
    track('publish', draft.id)
    const {
      rows: [addOp],
    } = await client.query<{ id: string }>(
      `select id from app_public.publish_operation
       where publish_id = $1 and operation = 'add' and target_id = $2
         and status = 'pending'`,
      [draft.id, treeB],
    )

    // Publish ONLY the add of B (wrong order — A still occupies "reuse").
    const {
      rows: [addBatch],
    } = await client.query(
      `select * from app_public.submit_publish($1, 'add B first', $2)`,
      [draft.id, [addOp!.id]],
    )
    track('publish', addBatch.id)
    await applyPublish({ publishId: addBatch.id }, buildPoolHelpers(pool))

    // The slug collision fails the op, the publish fails, and the retryable op
    // is carried back into the draft — nothing is corrupted or lost.
    const {
      rows: [addBatchRow],
    } = await client.query(
      `select status from app_public.publish where id = $1`,
      [addBatch.id],
    )
    expect(addBatchRow.status).toBe('failed')

    const {
      rows: [draftAfter],
    } = await client.query(`select * from app_public.draft_publish()`)
    expect(draftAfter).toBeTruthy()
    const {
      rows: [carriedAdd],
    } = await client.query<{ id: string; attempt_count: number }>(
      `select id, attempt_count from app_public.publish_operation
       where publish_id = $1 and operation = 'add' and target_id = $2
         and status = 'pending'`,
      [draftAfter.id, treeB],
    )
    expect(carriedAdd).toBeTruthy()
    expect(carriedAdd!.attempt_count).toBe(1)

    // Publish the delete of A on its own to free the slug.
    const {
      rows: [delOp],
    } = await client.query<{ id: string }>(
      `select id from app_public.publish_operation
       where publish_id = $1 and operation = 'delete' and target_id = $2
         and status = 'pending'`,
      [draftAfter.id, treeA],
    )
    const {
      rows: [delBatch],
    } = await client.query(
      `select * from app_public.submit_publish($1, 'delete A', $2)`,
      [draftAfter.id, [delOp!.id]],
    )
    track('publish', delBatch.id)
    await applyPublish({ publishId: delBatch.id }, buildPoolHelpers(pool))

    // Re-submit the remaining draft (the carried add of B) — now it applies.
    const {
      rows: [draft2],
    } = await client.query(`select * from app_public.draft_publish()`)
    await client.query(`select app_public.submit_publish($1, 'retry add B')`, [
      draft2.id,
    ])
    await applyPublish({ publishId: draft2.id }, buildPoolHelpers(pool))

    const { rows: pubB } = await client.query<{ slug_path: string }>(
      `select slug_path from app_public.published_tree where document_id = $1`,
      [docB],
    )
    expect(pubB).toHaveLength(1)
    expect(pubB[0]!.slug_path).toBe('reuse')
    const { rows: pubA } = await client.query(
      `select id from app_public.published_tree where document_id = $1`,
      [docA],
    )
    expect(pubA).toHaveLength(0)
  })

  test('history binary round-trips to the same static state as history.content', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    const { client } = handle
    await asPublisher(client)

    const { docId, draftId } = await seedPublishableDoc(
      client,
      'round-trip',
      'Round Trip',
    )
    await client.query(`select app_public.submit_publish($1, null)`, [draftId])

    await applyPublish({ publishId: draftId }, buildPoolHelpers(pool))

    const history = await fetchLatestPublishHistory(client, docId)
    expect(history.data).toBeInstanceOf(Buffer)
    expect(history.data.length).toBeGreaterThan(0)

    // Replay the binary into a fresh Y.Doc and verify the rebuilt static
    // state matches what we stored as content/metadata.
    using replay = makeYDoc()
    Y.applyUpdate(replay, new Uint8Array(history.data))
    const replayedMeta = replay.getMap('meta').toJSON()
    expect(replayedMeta).toMatchObject({
      slug: 'round-trip',
      name: 'Round Trip',
    })
    expect(replayedMeta).toEqual(history.metadata)
  })

  test('restarting applyPublish on a stuck applying publish resumes from the next pending op', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    const { client } = handle
    await asPublisher(client)

    const { draftId } = await seedPublishableDoc(client, 'resume', 'Resume')
    await client.query(`select app_public.submit_publish($1, null)`, [draftId])

    // Simulate a crash mid-apply: flip publish to 'applying', mark the
    // tree-add op as applied (one of the two ops), leave publish_content pending.
    await becomeOwner(client)
    await client.query(
      `update app_public.publish set status = 'applying' where id = $1`,
      [draftId],
    )
    await client.query(
      `update app_public.publish_operation
       set status = 'applied', applied_at = now()
       where publish_id = $1 and operation = 'add'`,
      [draftId],
    )
    await client.query('reset role')

    await applyPublish({ publishId: draftId }, buildPoolHelpers(pool))

    // After resume: publish 'applied', all ops 'applied', exactly one audit row.
    const {
      rows: [publishRow],
    } = await client.query(
      `select status from app_public.publish where id = $1`,
      [draftId],
    )
    expect(publishRow.status).toBe('applied')

    const { rows: ops } = await client.query(
      `select operation, status from app_public.publish_operation
       where publish_id = $1`,
      [draftId],
    )
    for (const op of ops) expect(op.status).toBe('applied')

    expect(await countAuditRowsForPublish(client, draftId)).toBe(1)
  })

  test('audit is written exactly once across retries', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    const { client } = handle
    await asPublisher(client)

    const { draftId } = await seedPublishableDoc(
      client,
      'audit-once',
      'AuditOnce',
    )
    await client.query(`select app_public.submit_publish($1, null)`, [draftId])

    await applyPublish({ publishId: draftId }, buildPoolHelpers(pool))
    // Re-invoke — start_applying_publish doesn't allow re-entry on 'applied',
    // so this is a true no-op. If the worker had crashed mid-audit, the
    // write_publish_audit helper's idempotency check would handle that path.
    await applyPublish({ publishId: draftId }, buildPoolHelpers(pool))

    expect(await countAuditRowsForPublish(client, draftId)).toBe(1)
  })

  test('one corrupt history binary does not block the audit (per-row compaction)', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    const { client } = handle
    await asPublisher(client)

    const { docId, draftId } = await seedPublishableDoc(
      client,
      'corrupt-history',
      'Corrupt History',
    )
    await client.query(`select app_public.submit_publish($1, null)`, [draftId])

    // Run apply once to populate document_publish_history.
    await applyPublish({ publishId: draftId }, buildPoolHelpers(pool))
    expect(await countAuditRowsForPublish(client, draftId)).toBe(1)

    // Corrupt the freshly-written history row's data. The bytes here are
    // not a valid Yjs update — compactYjsBinary will throw on this row.
    await becomeOwner(client)
    await client.query(
      `update app_public.document_publish_history
       set data = $2::bytea
       where document_id = $1`,
      [docId, Buffer.from([0xff, 0xff, 0xff, 0xff])],
    )

    // Restore publisher identity so the content-edit trigger fires and
    // queues a new publish op (the publish-op triggers early-return when
    // current_user_id() is null).
    await asPublisher(client)

    // Force a second publish round so applyPublish re-enters with a new
    // pending publish and runs compactHistoryBinaries over rows that now
    // include the corrupted one. Trigger via a content edit.
    await client.query(
      `update app_public.document_variant
       set current_content = '{"root":[{"type":"edit"}]}'::jsonb,
           content_hash = 'h-corrupt-history-edit'
       where id = app_private.baseline_variant_id($1)`,
      [docId],
    )
    const { rows: drafts } = await client.query<{ id: string }>(
      `select id from app_public.publish where status = 'draft'`,
    )
    const nextDraftId = drafts[0]!.id
    await client.query(`select app_public.submit_publish($1, null)`, [
      nextDraftId,
    ])

    // Should NOT throw despite the prior corrupt row; the per-row catch
    // skips it and the rest of the flow completes.
    await applyPublish({ publishId: nextDraftId }, buildPoolHelpers(pool))

    // Audit row for the second publish was written — proves the rest of
    // the in-txn work survived the corrupt-binary case.
    expect(await countAuditRowsForPublish(client, nextDraftId)).toBe(1)
  })
})
