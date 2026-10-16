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

  let inFlight = 0
  let appliedDuringFetch: TreeChange<TRow>[] = []
  let refreshes = 0

  const applyChanges = (changes: TreeChange<TRow>[]) => {
    if (inFlight > 0) appliedDuringFetch.push(...changes)
    writeRows((existing) => applyTreeChanges(existing, changes))
  }

  const fetchAndWrite = async (
    rootId: string | null,
    merge: (existing: TRow[], rows: TRow[]) => TRow[],
  ) => {
    inFlight += 1
    const start = appliedDuringFetch.length
    const generation = refreshes
    try {
      const rows = await fetchRows(rootId).catch(() => null)
      if (!rows || generation !== refreshes) return
      const replay = appliedDuringFetch.slice(start)
      writeRows((existing) => {
        const merged = merge(existing, rows)
        return applyTreeChanges(merged, replay) ?? merged
      })
    } finally {
      inFlight -= 1
      if (inFlight === 0) appliedDuringFetch = []
    }
  }

  const flush = () => {
    const { changes, subtreeRoots, refresh } = queue
    queue = emptyQueue()
    if (refresh) {
      refreshes += 1
      void fetchAndWrite(ROOT_SUBTREE_VARS.rootId, (_, rows) => rows)
      return
    }
    if (changes.length > 0) applyChanges(changes)
    for (const rootId of subtreeRoots) void fetchAndWrite(rootId, mergeRows)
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

  return { enqueue, refresh, cancel: scheduler.cancel }
}
