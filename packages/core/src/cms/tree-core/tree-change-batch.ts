import type { ApolloClient } from '@apollo/client'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import { createBurstScheduler } from '#utils/burst-scheduler.js'

import type {
  ResultOf,
  TreeChange,
  TreeDescriptor,
  TreeOperations,
  TreeRowLike,
} from './types.js'

import { collectBranchIds } from './compute-drop-target.js'
import { ROOT_SUBTREE_VARS } from './root-subtree-vars.js'
import { updateSubtreeRows } from './subtree-cache.js'

const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 16_000]

/** A `delete` names only the top of a deleted branch; its descendants go with it. */
function deleteBranch<TRow extends TreeRowLike>(
  byId: Map<string, TRow>,
  id: string | null | undefined,
) {
  if (!id || !byId.has(id)) return false
  for (const branchId of collectBranchIds([...byId.values()], id))
    byId.delete(branchId)
  return true
}

function upsertRow<TRow extends TreeRowLike>(
  byId: Map<string, TRow>,
  { event, row }: TreeChange<TRow>,
) {
  if (!row || (event === 'create') === byId.has(row.rowId)) return false
  byId.set(row.rowId, row)
  return true
}

function applyTreeChanges<TRow extends TreeRowLike>(
  existing: TRow[],
  changes: readonly TreeChange<TRow>[],
) {
  const byId = new Map(existing.map((row) => [row.rowId, row]))
  let changed = false
  for (const change of changes)
    changed =
      (change.event === 'delete'
        ? deleteBranch(byId, change.id)
        : upsertRow(byId, change)) || changed
  return changed ? [...byId.values()] : null
}

function mergeRows<TRow extends TreeRowLike>(
  existing: TRow[],
  rows: readonly TRow[],
) {
  const byId = new Map(existing.map((row) => [row.rowId, row]))
  for (const row of rows) byId.set(row.rowId, row)
  return [...byId.values()]
}

/**
 * Applies tree-change events in batches. Single-row events merge in one pass
 * after a short quiet period; a `subtree` event (a statement that rewrote a
 * node and its descendants, e.g. a folder move) refetches only that subtree,
 * and `refresh` (an event or a call) refetches the whole tree.
 */
export function treeChangeBatch<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(descriptor: TreeDescriptor<TOps, TRow, TNode>, client: ApolloClient) {
  const query = descriptor.operations.fetchSubtree
  const emptyQueue = () => ({
    changes: [] as TreeChange<TRow>[],
    subtreeRoots: new Set<string>(),
    refresh: false,
  })
  let queue = emptyQueue()

  const writeRows = (apply: (existing: TRow[]) => TRow[] | null) =>
    updateSubtreeRows(client.cache, descriptor, ROOT_SUBTREE_VARS, apply)

  const fetchRows = async (rootId: string | null) => {
    const { data } = await client.query({
      query,
      variables: { rootId },
      fetchPolicy: 'no-cache',
      context: { queryDeduplication: false },
    })
    return descriptor.readSubtreeRows(data) ?? []
  }

  let replay: TreeChange<TRow>[] | null = null
  let refreshes = 0
  let failures = 0
  let retry: ReturnType<typeof setTimeout> | undefined
  let chain = Promise.resolve()

  const applyChanges = (changes: TreeChange<TRow>[]) => {
    replay?.push(...changes)
    writeRows((existing) => applyTreeChanges(existing, changes))
  }

  /** A failed fetch stays queued and retries with backoff; after the last delay the next event flushes it. */
  const requeue = (rootId: string | null) => {
    if (rootId === null) queue.refresh = true
    else queue.subtreeRoots.add(rootId)
    const delay = RETRY_DELAYS_MS[failures]
    failures += 1
    if (delay === undefined) return
    clearTimeout(retry)
    retry = setTimeout(scheduler.schedule, delay)
  }

  const fetchOnce = async (
    rootId: string | null,
    merge: (existing: TRow[], rows: TRow[]) => TRow[],
    generation: number,
  ) => {
    if (generation !== refreshes) return
    const appliedDuringFetch: TreeChange<TRow>[] = []
    replay = appliedDuringFetch
    try {
      const rows = await fetchRows(rootId).catch(() => null)
      if (generation !== refreshes) return
      if (!rows) {
        requeue(rootId)
        return
      }
      failures = 0
      writeRows((existing) => {
        const merged = merge(existing, rows)
        return applyTreeChanges(merged, appliedDuringFetch) ?? merged
      })
    } finally {
      replay = null
    }
  }

  /** Fetches run one after another, so an older response never lands after a newer one. */
  const fetchAndWrite = (
    rootId: string | null,
    merge: (existing: TRow[], rows: TRow[]) => TRow[],
  ) => {
    const generation = refreshes
    chain = chain
      .then(() => fetchOnce(rootId, merge, generation))
      .catch(() => {})
  }

  const flush = () => {
    const { changes, subtreeRoots, refresh } = queue
    queue = emptyQueue()
    if (refresh) {
      refreshes += 1
      fetchAndWrite(ROOT_SUBTREE_VARS.rootId, (_, rows) => rows)
      return
    }
    if (changes.length > 0) applyChanges(changes)
    for (const rootId of subtreeRoots) fetchAndWrite(rootId, mergeRows)
  }

  const scheduler = createBurstScheduler(flush, { quietMs: 50, maxWaitMs: 250 })

  const enqueue = (data: ResultOf<TOps['subscription']> | null | undefined) => {
    const change = descriptor.readChange(data)
    if (!change) return
    if (change.event === 'refresh') queue.refresh = true
    else if (change.event === 'subtree' && change.id)
      queue.subtreeRoots.add(change.id)
    else queue.changes.push(change)
    scheduler.schedule()
  }

  const refresh = () => {
    queue.refresh = true
    scheduler.schedule()
  }

  const cancel = () => {
    scheduler.cancel()
    clearTimeout(retry)
  }

  return { enqueue, refresh, cancel }
}
