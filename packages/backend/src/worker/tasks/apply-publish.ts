import type { Task } from 'graphile-worker'
import type { PoolClient } from 'pg'

import type { PublishTreeKind } from '#gql-types.js'

import { compactYjsBinary } from '#lib/serialize.js'

type Helpers = Parameters<Task<'applyPublish'>>[1]

const COLLECTION_OP_CHUNK = 10_000

interface PendingOp {
  id: string
  operation: string
  tree: PublishTreeKind
  target_id: string
  payload: Record<string, unknown>
}

function applyFunctionFor(operation: string) {
  if (operation === 'publish_content')
    return 'app_private.apply_publish_content'
  if (operation === 'unpublish') return 'app_private.apply_unpublish'
  return 'app_private.apply_tree_op'
}

async function applyOp(helpers: Helpers, op: PendingOp) {
  try {
    await helpers.query(`select ${applyFunctionFor(op.operation)}($1)`, [op.id])
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error'
    helpers.logger.error(
      `applyPublish: op ${op.id} (${op.operation}) failed: ${msg}`,
    )
    await helpers.query(`select app_private.mark_op_failed($1, $2)`, [
      op.id,
      msg,
    ])
  }
}

/** Applies collection item ops chunk by chunk; false when aborted in between. */
async function applyCollectionOps(helpers: Helpers, publishId: string) {
  for (;;) {
    if (helpers.abortSignal?.aborted) return false
    // oxlint-disable-next-line no-await-in-loop
    const { rows } = await helpers.query<{ taken: number }>(
      `select app_private.apply_collection_ops($1, $2) as taken`,
      [publishId, COLLECTION_OP_CHUNK],
    )
    if ((rows[0]?.taken ?? 0) < COLLECTION_OP_CHUNK) return true
  }
}

export const applyPublish: Task<'applyPublish'> = async (payload, helpers) => {
  const { publishId } = payload

  const startRes = await helpers.query<{ id: string }>(
    `select id from app_private.start_applying_publish($1)`,
    [publishId],
  )
  if (!startRes.rows[0]?.id) {
    helpers.logger.info(
      `applyPublish: publish ${publishId} not pending/applying; skip`,
    )
    return
  }

  helpers.logger.info(`applyPublish: applying ${publishId}`)
  if (!(await applyCollectionOps(helpers, publishId))) {
    helpers.logger.info(
      `applyPublish: ${publishId} aborted between collection chunks; will resume on retry`,
    )
    return
  }
  await helpers.query(`select app_private.apply_tree_ops($1)`, [publishId])

  const { rows: ops } = await helpers.query<PendingOp>(
    `select id, operation, tree, target_id, payload
     from app_private.list_pending_publish_ops($1)`,
    [publishId],
  )

  for (const op of ops) {
    if (helpers.abortSignal?.aborted) {
      helpers.logger.info(
        `applyPublish: ${publishId} aborted mid-loop; will resume on retry`,
      )
      return
    }
    // oxlint-disable-next-line no-await-in-loop
    await applyOp(helpers, op)
  }

  await helpers.withPgClient(async (client) => {
    await client.query('begin')
    try {
      await client.query(`select app_private.finish_publish($1)`, [publishId])
      await compactHistoryBinaries(client, publishId, helpers)
      await client.query(`select app_private.write_publish_audit($1)`, [
        publishId,
      ])
      await client.query('commit')
    } catch (e) {
      await client.query('rollback')
      throw e
    }
  })
  helpers.logger.info(`applyPublish: finished ${publishId}`)
}

async function compactHistoryBinaries(
  client: PoolClient,
  publishId: string,
  helpers: Helpers,
) {
  const { rows } = await client.query<{ id: string; data: Buffer }>(
    `select id, data from app_public.document_publish_history
     where publish_id = $1 and data is not null`,
    [publishId],
  )
  if (rows.length === 0) return

  const ids: string[] = []
  const datas: Buffer[] = []
  for (const row of rows) {
    try {
      datas.push(compactYjsBinary(row.data))
      ids.push(row.id)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error'
      helpers.logger.warn(
        `compactHistoryBinaries: skipping row ${row.id} (${msg})`,
      )
    }
  }
  if (ids.length === 0) return
  await client.query(
    `update app_public.document_publish_history dph
     set data = m.data
     from unnest($1::uuid[], $2::bytea[]) as m(id, data)
     where dph.id = m.id`,
    [ids, datas],
  )
}
