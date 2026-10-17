import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { prunePublishHistory } from '#worker/tasks/prune-publish-history.js'

import {
  becomeOwner,
  openOwnerClient,
  openTestClient,
} from '../helpers/pg-session.js'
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

async function seedRestorableDoc(client: import('pg').PoolClient) {
  const docId = await makeDoc(client)
  cleanup.push(docId)
  await client.query(
    `insert into app_public.document_variant (id, document_id, display_name, data, order_index)
     values ($1, $1, 'Default', '\\x00'::bytea, 'a0')`,
    [docId],
  )
  await seedHistoryRows(
    client,
    docId,
    Array.from({ length: 25 }, (_, i) => ({ daysAgo: 400 + i })),
  )
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.document_publish_history
     where document_id = $1 order by created_at limit 1`,
    [docId],
  )
  return { docId, oldestId: rows[0]!.id }
}

async function historyExists(client: import('pg').PoolClient, id: string) {
  const { rowCount } = await client.query(
    `select from app_public.document_publish_history where id = $1`,
    [id],
  )
  return rowCount === 1
}

describe('prunePublishHistory', () => {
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
      prunePublishHistory({}, buildPoolHelpers(pool)),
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

    await prunePublishHistory({}, buildPoolHelpers(pool))

    const { rows: remaining } = await handle.client.query<{ n: number }>(
      `select count(*)::int as n from app_public.document_publish_history
       where document_id = $1`,
      [docId],
    )
    expect(remaining[0]!.n).toBeLessThanOrEqual(20)
  })

  test('keeps the newest entry of every variant', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    await becomeOwner(handle.client)
    const { docId } = await seedRestorableDoc(handle.client)
    const { rows } = await handle.client.query<{ id: string }>(
      `insert into app_public.document_publish_history
         (document_id, variant_id, content, metadata, action, published_by, created_at)
       values ($1, $1, '{}'::jsonb, '{}'::jsonb, 'publish', $2, now() - interval '500 days')
       returning id`,
      [docId, TEST_USER_ID],
    )

    await prunePublishHistory({}, buildPoolHelpers(pool))

    expect(await historyExists(handle.client, rows[0]!.id)).toBe(true)
  })

  test('keeps a snapshot a queued restore still has to load', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    await becomeOwner(handle.client)
    const { docId, oldestId } = await seedRestorableDoc(handle.client)
    await handle.client.query(
      `insert into app_private.pending_content_restore (variant_id, history_id)
       values ($1, $2)`,
      [docId, oldestId],
    )

    await prunePublishHistory({}, buildPoolHelpers(pool))

    expect(await historyExists(handle.client, oldestId)).toBe(true)
  })

  test('keeps a snapshot a restore claims while the prune runs', async () => {
    const pool = getDbPool()
    await using handle = await openTestClient()
    await becomeOwner(handle.client)
    const { docId, oldestId } = await seedRestorableDoc(handle.client)

    await using restore = await openOwnerClient()
    await restore.client.query('begin')
    await restore.client.query(
      `select from app_public.document_publish_history where id = $1 for key share`,
      [oldestId],
    )
    await restore.client.query(
      `insert into app_private.pending_content_restore (variant_id, history_id)
       values ($1, $2)`,
      [docId, oldestId],
    )
    const pruned = prunePublishHistory({}, buildPoolHelpers(pool))
    await new Promise((resolve) => setTimeout(resolve, 300))
    await restore.client.query('commit')
    await pruned

    expect(await historyExists(handle.client, oldestId)).toBe(true)
  })
})
