import type { PoolClient } from 'pg'

import { becomeOwner, becomeUser, withRootDb } from './utils.js'

export async function withPublisher<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return withRootDb(async (client) => {
    await becomeUser(
      client,
      'pub-user',
      'pub@test.com',
      'Publisher',
      'publisher',
    )
    return fn(client)
  })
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
