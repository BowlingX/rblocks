import type { Pool, PoolClient } from 'pg'

import { config } from '#config.js'
import { permissionsForRole } from '#lib/permissions.js'
import { applyPublish } from '#worker/tasks/apply-publish.js'

import {
  becomeOwner,
  becomeUser,
  openTestClient,
  withRootDb,
} from './pg-session.js'
import { buildPoolHelpers } from './worker-helpers.js'

export function becomePublisher(client: PoolClient) {
  return becomeUser(
    client,
    'pub-user',
    'pub@test.com',
    'Publisher',
    'publisher',
  )
}

export async function withPublisher<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return withRootDb(async (client) => {
    await becomePublisher(client)
    return fn(client)
  })
}

/**
 * Applies the current draft synchronously in the test session, the way the
 * worker would: collection items, tree ops, then content, then the publish is finished and,
 * when asked, audited. `applyAsWorker` applies without the submitter's claims.
 * Returns the publish id and the audit row id.
 */
export async function submitAndApplyDraft(
  client: PoolClient,
  options: {
    audit?: boolean
    applyAsWorker?: boolean
    excludeOpIds?: string[]
  } = {},
) {
  const publishId = await submitDraft(client, options.excludeOpIds)
  return applySubmitted(client, publishId, options)
}

export async function submitDraft(client: PoolClient, excludeOpIds?: string[]) {
  const { rows } = await client.query<{ id: string }>(
    `select (app_public.submit_publish($1, null, null, $2)).id`,
    [await currentDraftId(client), excludeOpIds ?? null],
  )
  return rows[0]!.id
}

export async function applySubmitted(
  client: PoolClient,
  publishId: string,
  options: { audit?: boolean; applyAsWorker?: boolean } = {},
) {
  if (options.applyAsWorker) await becomeOwner(client)
  await client.query(`select app_private.start_applying_publish($1)`, [
    publishId,
  ])
  await client.query(`select app_private.apply_collection_ops($1, 10000)`, [
    publishId,
  ])
  await client.query(`select app_private.apply_tree_ops($1)`, [publishId])
  await client.query(
    `select app_private.apply_publish_content(id) from app_private.list_pending_publish_ops($1)
     where operation = 'publish_content'`,
    [publishId],
  )
  await client.query(
    `select app_private.apply_unpublish(id) from app_private.list_pending_publish_ops($1)
     where operation = 'unpublish'`,
    [publishId],
  )
  await client.query(`select app_private.finish_publish($1)`, [publishId])
  if (!options.audit) return { publishId, auditId: null }
  const { rows } = await client.query<{ audit_id: string }>(
    `select app_private.write_publish_audit($1) as audit_id`,
    [publishId],
  )
  return { publishId, auditId: rows[0]!.audit_id }
}

/** Production reaches the sweep only from a security-definer caller, so a test has to as well. */
export async function sweepPublishOps(client: PoolClient, publishId: string) {
  await becomeOwner(client)
  await client.query('select app_private.cleanup_publish_ops($1)', [publishId])
  await becomePublisher(client)
}

/**
 * Session-scoped publisher identity + row tracking for specs that seed
 * committed fixtures in beforeAll and tear them down in afterAll (unlike
 * `withPublisher`, whose transaction rolls back).
 */
export function createPublishTestContext(userId: string) {
  const tracked: { table: string; id: string }[] = []
  const track = (table: string, id: string) => {
    tracked.push({ table, id })
  }
  const becomePublisher = async (client: PoolClient) => {
    await client.query(
      `select set_config('role', $1, false),
              set_config('jwt.claims.user_id', $2, false),
              set_config('jwt.claims.role', 'publisher', false),
              set_config('jwt.claims.permissions', $3, false)`,
      [config.DB_ROLE_USER, userId, permissionsForRole('publisher').join(' ')],
    )
  }
  return {
    track,
    becomePublisher,
    async withPublisherSession(
      pool: Pool,
      fn: (client: PoolClient) => Promise<void>,
    ) {
      await pool.query(
        `insert into app_auth."user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
         values ($1, $1, $2, true, 'publisher', now(), now())
         on conflict (id) do update set role = 'publisher'`,
        [userId, `${userId}@test.com`],
      )
      await using handle = await openTestClient()
      await becomePublisher(handle.client)
      await fn(handle.client)
    },
    async submitAndApply(client: PoolClient, pool: Pool) {
      const {
        rows: [draft],
      } = await client.query<{ id: string }>(
        `select * from app_public.current_draft_publish()`,
      )
      const publishId = draft!.id
      track('publish', publishId)
      await client.query(`select app_public.submit_publish($1, null)`, [
        publishId,
      ])
      await applyPublish({ publishId }, buildPoolHelpers(pool))
      return publishId
    },
    async dispose() {
      await using handle = await openTestClient()
      const { client } = handle
      await becomeOwner(client)
      for (const { table, id } of tracked.toReversed()) {
        await client.query(`delete from app_public.${table} where id = $1`, [
          id,
        ])
      }
      await client.query(`delete from app_auth."user" where id = $1`, [userId])
    },
  }
}

export async function baselineVariantId(
  client: Pool | PoolClient,
  documentId: string,
): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    `select app_private.baseline_variant_id($1) as id`,
    [documentId],
  )
  return rows[0]!.id
}

export async function currentDraftId(client: PoolClient): Promise<string> {
  const {
    rows: [row],
  } = await client.query(`select * from app_public.current_draft_publish()`)
  return row.id as string
}

/**
 * Test-only synchronous unpublish: queues `unpublish` for the variant and
 * immediately applies it via `apply_unpublish`, bypassing the worker. The
 * production path is `queueVariantUnpublish` + `submitPublish`; this helper
 * is the equivalent of `publish_document`'s synchronous shape for tests.
 */
export async function unpublishVariantSync(
  client: PoolClient,
  variantId: string,
) {
  const {
    rows: [opRow],
  } = await client.query<{ id: string }>(
    `select (app_public.queue_variant_unpublish($1)).id as id`,
    [variantId],
  )
  await client.query(`select app_private.apply_unpublish($1)`, [opRow!.id])
}

/**
 * Simulates a worker-failed publish out-of-band: marks every op of the
 * publish as 'failed', then flips the publish row to 'failed' (which fires
 * the carry-on-failure trigger). Runs as the schema owner; leaves the
 * session in owner role on return.
 */
export async function simulateFailedPublish(
  client: PoolClient,
  publishId: string,
) {
  await becomeOwner(client)
  await client.query(
    `update app_public.publish_operation
     set status = 'failed', error_reason = 'simulated', applied_at = now()
     where publish_id = $1`,
    [publishId],
  )
  await client.query(
    `update app_public.publish set status = 'failed' where id = $1`,
    [publishId],
  )
}

export async function publishVariant(client: PoolClient, variantId: string) {
  await client.query(
    `update app_public.document_variant
     set status = 'published', published_at = now(),
         published_data = coalesce(current_content, '{}'::jsonb),
         published_metadata = coalesce(current_metadata, '{}'::jsonb)
     where id = $1`,
    [variantId],
  )
}
