import type { Task } from 'graphile-worker'
import type { PoolClient } from 'pg'

import { compactYjsBinary, serializeFromBinary } from '#lib/serialize.js'

type Helpers = Parameters<Task<'applyPublish'>>[1]

const COLLECTION_OP_CHUNK = 10_000
const CONTENT_OP_CHUNK = 50

const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : 'Unknown error'

async function applyOp(helpers: Helpers, id: string) {
  try {
    await helpers.query(`select app_private.apply_publish_op($1)`, [id])
  } catch (e) {
    const message = errorMessage(e)
    helpers.logger.error(`applyPublish: op ${id} failed: ${message}`)
    await helpers.query(`select app_private.mark_op_failed($1, $2)`, [
      id,
      message,
    ])
  }
}

async function applyChunk(helpers: Helpers, ids: string[]) {
  try {
    await helpers.query(`select app_private.apply_publish_ops($1)`, [ids])
  } catch (e) {
    helpers.logger.warn(
      `applyPublish: a chunk failed (${errorMessage(e)}); applying it one operation at a time`,
    )
    for (const id of ids) {
      // oxlint-disable-next-line no-await-in-loop
      await applyOp(helpers, id)
    }
  }
}

/** Writes the references a store had to skip, which decide what the live content may load. */
async function repairStaleRefs(helpers: Helpers, publishId: string) {
  const { rows } = await helpers.query<{ id: string }>(
    `select s.variant_id as id
     from app_private.stale_variant_refs s
     join app_public.publish_operation po on po.target_id = s.variant_id
     where po.publish_id = $1 and po.operation = 'publish_content' and po.status = 'pending'`,
    [publishId],
  )
  for (const { id } of rows) {
    // oxlint-disable-next-line no-await-in-loop
    await helpers.withPgClient((client) => repairVariantRefs(client, id))
  }
}

async function repairVariantRefs(client: PoolClient, variantId: string) {
  await client.query('begin')
  try {
    const { rows } = await client.query<{ data: Buffer }>(
      `select data from app_public.document_variant where id = $1 for update`,
      [variantId],
    )
    if (rows[0]) {
      const { refs } = serializeFromBinary(rows[0].data)
      await client.query(
        `select app_private.write_variant_refs($1, $2::app_public.reference_kind[], $3::uuid[])`,
        [variantId, refs.kinds, refs.ids],
      )
    }
    await client.query('commit')
  } catch (e) {
    await client.query('rollback')
    throw e
  }
}

async function applyPendingOps(helpers: Helpers, publishId: string) {
  const { rows } = await helpers.query<{ id: string }>(
    `select id from app_private.list_pending_publish_ops($1)`,
    [publishId],
  )
  for (let start = 0; start < rows.length; start += CONTENT_OP_CHUNK) {
    if (helpers.abortSignal?.aborted) return false
    const ids = rows.slice(start, start + CONTENT_OP_CHUNK).map((row) => row.id)
    // oxlint-disable-next-line no-await-in-loop
    await applyChunk(helpers, ids)
  }
  return true
}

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

function phaseTimer() {
  let last = performance.now()
  const phases: string[] = []
  return {
    lap(name: string) {
      const now = performance.now()
      phases.push(`${name} ${Math.round(now - last)} ms`)
      last = now
    },
    summary: () => phases.join(', '),
  }
}

export const applyPublish: Task<'applyPublish'> = async (payload, helpers) => {
  const { publishId } = payload
  const timer = phaseTimer()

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
  timer.lap('collections')
  await helpers.query(`select app_private.apply_tree_ops($1)`, [publishId])
  timer.lap('tree')
  await repairStaleRefs(helpers, publishId)

  if (!(await applyPendingOps(helpers, publishId))) {
    helpers.logger.info(
      `applyPublish: ${publishId} aborted between chunks; will resume on retry`,
    )
    return
  }

  timer.lap('content')
  await helpers.withPgClient(async (client) => {
    await client.query('begin')
    try {
      await client.query(`select app_private.finish_publish($1)`, [publishId])
      timer.lap('finish')
      await compactHistoryBinaries(client, publishId, helpers)
      timer.lap('compact')
      await client.query(`select app_private.write_publish_audit($1)`, [
        publishId,
      ])
      await client.query('commit')
    } catch (e) {
      await client.query('rollback')
      throw e
    }
  })
  timer.lap('audit')
  helpers.logger.info(
    `applyPublish: finished ${publishId} (${timer.summary()})`,
  )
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
      helpers.logger.warn(
        `compactHistoryBinaries: skipping row ${row.id} (${errorMessage(e)})`,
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
