import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { pruneDocumentPublishHistory } from '#worker/tasks/prune-document-publish-history.js'

import { becomeOwner, openTestClient } from '../helpers/pg-session.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

async function makeDoc(client: import('pg').PoolClient): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    `insert into app_public.document default values returning id`,
  )
  return rows[0]!.id
}

const TEST_USER_ID = 'prune-test-user'
const cleanup: string[] = []

beforeAll(async () => {
  const pool = getDbPool()
  await pool.query(
    `insert into app_auth."user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
     values ($1, 'Prune', 'prune@test.com', true, 'user', now(), now())
     on conflict (id) do nothing`,
    [TEST_USER_ID],
  )
})

afterAll(async () => {
  await using handle = await openTestClient()
  await becomeOwner(handle.client)
  for (const id of cleanup) {
    await handle.client.query(`delete from app_public.document where id = $1`, [
      id,
    ])
  }
  await handle.client.query(`delete from app_auth."user" where id = $1`, [
    TEST_USER_ID,
  ])
})

async function seedHistoryRows(
  client: import('pg').PoolClient,
  documentId: string,
  rows: { daysAgo: number }[],
): Promise<void> {
  for (const { daysAgo } of rows) {
    await client.query(
      `insert into app_public.document_publish_history
         (document_id, variant_id, content, metadata, action, published_by, created_at)
       values ($1, null, '{}'::jsonb, '{}'::jsonb, 'publish', $2,
               now() - ($3 || ' days')::interval)`,
      [documentId, TEST_USER_ID, daysAgo],
    )
  }
}

describe('pruneDocumentPublishHistory', () => {
  test('runs without SQL error against the live schema', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    await becomeOwner(handle.client)
    const docId = await makeDoc(handle.client)
    cleanup.push(docId)

    // Mix of fresh and old rows so both prune paths actually execute.
    await seedHistoryRows(handle.client, docId, [
      { daysAgo: 0 },
      { daysAgo: 1 },
      { daysAgo: 2 },
      { daysAgo: 100 },
      { daysAgo: 400 },
    ])

    await expect(
      pruneDocumentPublishHistory({}, buildPoolHelpers(pool)),
    ).resolves.not.toThrow()
  })

  test('keeps the N most recent rows per document', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    await becomeOwner(handle.client)
    const docId = await makeDoc(handle.client)
    cleanup.push(docId)

    // 25 rows, all old enough to be candidates. KEEP_RECENT defaults to 20.
    const rows = Array.from({ length: 25 }, (_, i) => ({ daysAgo: 400 + i }))
    await seedHistoryRows(handle.client, docId, rows)

    await pruneDocumentPublishHistory({}, buildPoolHelpers(pool))

    const { rows: remaining } = await handle.client.query<{ n: number }>(
      `select count(*)::int as n from app_public.document_publish_history
       where document_id = $1`,
      [docId],
    )
    expect(remaining[0]!.n).toBeLessThanOrEqual(20)
  })

  test('keeps a snapshot a queued restore still has to load', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    await becomeOwner(handle.client)
    const docId = await makeDoc(handle.client)
    cleanup.push(docId)
    await handle.client.query(
      `insert into app_public.document_variant (id, document_id, display_name, data, order_index)
       values ($1, $1, 'Default', '\\x00'::bytea, 'a0')`,
      [docId],
    )
    await seedHistoryRows(
      handle.client,
      docId,
      Array.from({ length: 25 }, (_, i) => ({ daysAgo: 400 + i })),
    )
    const { rows: oldest } = await handle.client.query<{ id: string }>(
      `select id from app_public.document_publish_history
       where document_id = $1 order by created_at limit 1`,
      [docId],
    )
    await handle.client.query(
      `insert into app_private.pending_content_restore (variant_id, history_id)
       values ($1, $2)`,
      [docId, oldest[0]!.id],
    )

    await pruneDocumentPublishHistory({}, buildPoolHelpers(pool))

    const { rows: kept } = await handle.client.query(
      `select 1 from app_public.document_publish_history where id = $1`,
      [oldest[0]!.id],
    )
    expect(kept).toHaveLength(1)
  })
})
