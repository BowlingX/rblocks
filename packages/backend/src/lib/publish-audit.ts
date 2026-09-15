import type { PoolClient } from 'pg'

import type {
  AuditContentDiff,
  AuditTreeChange,
  AuditTreeChanges,
  PublishTreeKind,
} from '#gql-types.js'

interface AppliedOp {
  id: string
  operation: string
  tree: PublishTreeKind
  target_id: string
  payload: Record<string, unknown>
  status: string
  before_published_content: unknown
  before_published_metadata: unknown
}

// The shapes the audit resolvers read back out of the stored JSON.
type ContentDiff = Omit<AuditContentDiff, '__typename'>
type TreeChange = Omit<AuditTreeChange, '__typename'>
type TreeChangesSummary = Omit<AuditTreeChanges, '__typename'>

interface AfterSnapshot {
  documentId: string
  content: unknown
  metadata: unknown
}

function isContentOp(op: AppliedOp) {
  return op.operation === 'publish_content' || op.operation === 'unpublish'
}

function appliedContentOps(ops: AppliedOp[]) {
  return ops.filter((op) => isContentOp(op) && op.status === 'applied')
}

export async function writePublishAudit(client: PoolClient, publishId: string) {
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
    appliedContentOps(appliedOps).map((o) => o.target_id),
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

async function fetchAfterSnapshots(client: PoolClient, variantIds: string[]) {
  if (variantIds.length === 0) return new Map<string, AfterSnapshot>()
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
  after: Map<string, AfterSnapshot>,
) {
  return appliedContentOps(ops).map((o) => {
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

function uniqueAffectedDocs(ops: AppliedOp[], diffs: ContentDiff[]) {
  const set = new Set<string>(diffs.map((d) => d.documentId))
  for (const op of ops) {
    if (op.tree === 'document' && op.status === 'applied' && !isContentOp(op)) {
      set.add(op.target_id)
    }
  }
  return [...set]
}
