import type { Task } from 'graphile-worker'
import type { PoolClient } from 'pg'

import { compactYjsBinary } from '#lib/serialize.js'

type Helpers = Parameters<Task<'applyPublish'>>[1]

interface PendingOp {
  id: string
  operation: string
  tree: string
  target_id: string
  payload: Record<string, unknown>
}

interface AppliedOp extends PendingOp {
  status: string
  before_published_content: unknown
  before_published_metadata: unknown
}

interface ContentDiff {
  documentId: string
  before: unknown
  after: unknown
  beforeMetadata: unknown
  afterMetadata: unknown
}

interface TreeChange {
  targetId: string
  tree: string
  newSlug?: string
}

interface TreeChangesSummary {
  add: TreeChange[]
  move: TreeChange[]
  renameSlug: TreeChange[]
  updateMetadata: TreeChange[]
  delete: TreeChange[]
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
    const fn =
      op.operation === 'publish_content'
        ? 'app_private.apply_publish_content'
        : op.operation === 'unpublish'
          ? 'app_private.apply_unpublish'
          : 'app_private.apply_tree_op'
    try {
      // oxlint-disable-next-line no-await-in-loop
      await helpers.query(`select ${fn}($1)`, [op.id])
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error'
      helpers.logger.error(
        `applyPublish: op ${op.id} (${op.operation}) failed: ${msg}`,
      )
      // oxlint-disable-next-line no-await-in-loop
      await helpers.query(`select app_private.mark_op_failed($1, $2)`, [
        op.id,
        msg,
      ])
    }
  }

  await helpers.withPgClient(async (client) => {
    await client.query('begin')
    try {
      await client.query(`select app_private.finish_publish($1)`, [publishId])
      await compactHistoryBinaries(client, publishId, helpers)
      await writePublishAudit(client, publishId)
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

async function writePublishAudit(client: PoolClient, publishId: string) {
  const { rows: pubRows } = await client.query<{ status: string }>(
    `select status from app_public.publish where id = $1`,
    [publishId],
  )
  const status = pubRows[0]?.status
  if (!status) return

  const { rows: appliedOps } = await client.query<AppliedOp>(
    `select id, operation, tree, target_id, payload, status,
            before_published_content, before_published_metadata
     from app_public.publish_operation where publish_id = $1`,
    [publishId],
  )

  const { counts, treeChanges } = summariseOps(appliedOps)
  const afterSnapshots = await fetchAfterSnapshots(
    client,
    appliedOps
      .filter(
        (o) =>
          (o.operation === 'publish_content' || o.operation === 'unpublish') &&
          o.status === 'applied',
      )
      .map((o) => o.target_id),
  )
  const contentDiffs = buildContentDiffs(appliedOps, afterSnapshots)
  const affectedDocs = uniqueAffectedDocs(appliedOps, contentDiffs)
  const action = status === 'failed' ? 'PUBLISH_FAILED' : 'PUBLISH_APPLIED'

  await client.query(
    `select app_private.write_publish_audit(
       $1, $2::app_public.audit_action, $3, $4, $5, $6,
       $7::uuid[], $8::jsonb, $9::jsonb
     )`,
    [
      publishId,
      action,
      counts.total,
      counts.applied,
      counts.failed,
      counts.skipped,
      affectedDocs,
      JSON.stringify(treeChanges),
      JSON.stringify(contentDiffs),
    ],
  )
}

async function fetchAfterSnapshots(
  client: PoolClient,
  variantIds: string[],
): Promise<
  Map<string, { documentId: string; content: unknown; metadata: unknown }>
> {
  if (variantIds.length === 0) return new Map()
  const { rows } = await client.query<{
    id: string
    document_id: string
    published_data: unknown
    published_metadata: unknown
  }>(
    `select id, document_id, published_data, published_metadata
     from app_public.document_variant
     where id = any($1::uuid[])`,
    [variantIds],
  )
  return new Map(
    rows.map((r) => [
      r.id,
      {
        documentId: r.document_id,
        content: r.published_data,
        metadata: r.published_metadata,
      },
    ]),
  )
}

function summariseOps(ops: AppliedOp[]) {
  const counts = { total: ops.length, applied: 0, failed: 0, skipped: 0 }
  const treeChanges: TreeChangesSummary = {
    add: [],
    move: [],
    renameSlug: [],
    updateMetadata: [],
    delete: [],
  }
  const opToBucket: Record<string, keyof TreeChangesSummary> = {
    add: 'add',
    move: 'move',
    rename_slug: 'renameSlug',
    update_metadata: 'updateMetadata',
    delete: 'delete',
  }
  for (const op of ops) {
    if (op.status === 'applied') counts.applied++
    else if (op.status === 'failed') counts.failed++
    else if (op.status === 'skipped') counts.skipped++

    if (op.status !== 'applied') continue
    const bucketKey = opToBucket[op.operation]
    if (!bucketKey) continue
    const entry: TreeChange = { targetId: op.target_id, tree: op.tree }
    if (op.operation === 'rename_slug') {
      entry.newSlug = op.payload['new_slug'] as string | undefined
    }
    treeChanges[bucketKey].push(entry)
  }
  return { counts, treeChanges }
}

function buildContentDiffs(
  ops: AppliedOp[],
  after: Map<
    string,
    { documentId: string; content: unknown; metadata: unknown }
  >,
): ContentDiff[] {
  return ops
    .filter(
      (o) =>
        (o.operation === 'publish_content' || o.operation === 'unpublish') &&
        o.status === 'applied',
    )
    .map((o) => {
      const snap = after.get(o.target_id)

      const documentId = snap?.documentId ?? o.target_id
      return {
        documentId,
        before: o.before_published_content ?? null,
        after: snap?.content ?? null,
        beforeMetadata: o.before_published_metadata ?? null,
        afterMetadata: snap?.metadata ?? null,
      }
    })
}

function uniqueAffectedDocs(ops: AppliedOp[], diffs: ContentDiff[]): string[] {
  const set = new Set<string>(diffs.map((d) => d.documentId))
  for (const op of ops) {
    if (
      op.tree === 'document' &&
      op.status === 'applied' &&
      op.operation !== 'publish_content' &&
      op.operation !== 'unpublish'
    ) {
      set.add(op.target_id)
    }
  }
  return [...set]
}
