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

type MergeRows<TRow> = (existing: TRow[], rows: TRow[]) => TRow[]

interface FetchOutcome {
  fetched: () => void
  failed: (rootId: string | null) => void
}

/** Runs subtree fetches one after another, so an older response never lands after a newer one, and replays changes applied while a fetch was in flight. */
class SubtreeFetches<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
> {
  readonly #descriptor: TreeDescriptor<TOps, TRow, TNode>
  readonly #client: ApolloClient
  readonly #outcome: FetchOutcome
  #replay: TreeChange<TRow>[] | null = null
  #generation = 0
  #chain = Promise.resolve()

  constructor(
    descriptor: TreeDescriptor<TOps, TRow, TNode>,
    client: ApolloClient,
    outcome: FetchOutcome,
  ) {
    this.#descriptor = descriptor
    this.#client = client
    this.#outcome = outcome
  }

  apply(changes: TreeChange<TRow>[]) {
    this.#replay?.push(...changes)
    this.#write((existing) => applyTreeChanges(existing, changes))
  }

  fetch(rootId: string | null, merge: MergeRows<TRow> = mergeRows) {
    const started = this.#generation
    this.#chain = this.#chain
      .then(() => this.#fetchOnce(rootId, merge, started))
      .catch(() => {})
  }

  /** Refetches the whole tree and drops subtree fetches queued before it. */
  refetchAll() {
    this.#generation += 1
    this.fetch(ROOT_SUBTREE_VARS.rootId, (_, rows) => rows)
  }

  #write(apply: (existing: TRow[]) => TRow[] | null) {
    updateSubtreeRows(
      this.#client.cache,
      this.#descriptor,
      ROOT_SUBTREE_VARS,
      apply,
    )
  }

  async #rows(rootId: string | null) {
    const { data } = await this.#client.query({
      query: this.#descriptor.operations.fetchSubtree,
      variables: { rootId },
      fetchPolicy: 'no-cache',
      context: { queryDeduplication: false },
    })
    return this.#descriptor.readSubtreeRows(data) ?? []
  }

  async #fetchOnce(
    rootId: string | null,
    merge: MergeRows<TRow>,
    started: number,
  ) {
    if (started !== this.#generation) return
    const appliedDuringFetch: TreeChange<TRow>[] = []
    this.#replay = appliedDuringFetch
    try {
      const rows = await this.#rows(rootId).catch(() => null)
      if (started !== this.#generation) return
      if (!rows) {
        this.#outcome.failed(rootId)
        return
      }
      this.#outcome.fetched()
      this.#write((existing) => {
        const merged = merge(existing, rows)
        return applyTreeChanges(merged, appliedDuringFetch) ?? merged
      })
    } finally {
      this.#replay = null
    }
  }
}

/** Retries with growing delays; after the last one it waits for the next event. */
function retryBackoff(retry: () => void) {
  let failures = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  return {
    succeeded: () => {
      failures = 0
    },
    failed: () => {
      const delay = RETRY_DELAYS_MS[failures]
      failures += 1
      if (delay === undefined) return
      clearTimeout(timer)
      timer = setTimeout(retry, delay)
    },
    cancel: () => clearTimeout(timer),
  }
}

const emptyQueue = <TRow>() => ({
  changes: [] as TreeChange<TRow>[],
  subtreeRoots: new Set<string>(),
  refresh: false,
})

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
  let queue = emptyQueue<TRow>()
  const backoff = retryBackoff(() => scheduler.schedule())
  const fetches = new SubtreeFetches(descriptor, client, {
    fetched: backoff.succeeded,
    failed: (rootId) => {
      if (rootId === null) queue.refresh = true
      else queue.subtreeRoots.add(rootId)
      backoff.failed()
    },
  })

  const flush = () => {
    const { changes, subtreeRoots, refresh } = queue
    queue = emptyQueue()
    if (refresh) {
      fetches.refetchAll()
      return
    }
    if (changes.length > 0) fetches.apply(changes)
    for (const rootId of subtreeRoots) fetches.fetch(rootId)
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

  return {
    enqueue,
    refresh: () => {
      queue.refresh = true
      scheduler.schedule()
    },
    cancel: () => {
      scheduler.cancel()
      backoff.cancel()
    },
  }
}
