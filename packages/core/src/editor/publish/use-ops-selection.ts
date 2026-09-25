'use client'

import { useCallback, useMemo, useState } from 'react'

import type { OpsSelection, PublishOp, PublishSummary } from '#cms/publish'
import type { RowSelectionState } from '#ui/data-grid'

const EMPTY_OPS: never[] = []

/**
 * `exclude`: every pending op but `ids`, including pages not loaded yet.
 * `include`: only `ids`; entered once every loaded row is unticked, so
 * "none" never submits the unloaded rest.
 */
interface SelectionState {
  mode: 'exclude' | 'include'
  ids: ReadonlySet<string>
}

const ALL: SelectionState = { mode: 'exclude', ids: new Set() }
const NONE: SelectionState = { mode: 'include', ids: new Set() }

/** Keeps the choices for rows not loaded right now; only loaded rows change. */
function nextSelection(
  current: SelectionState,
  ops: PublishOp[],
  next: RowSelectionState,
  allLoaded: boolean,
): SelectionState {
  const checked = ops.filter((op) => next[op.rowId])
  if (checked.length === 0) return NONE
  if (checked.length === ops.length && allLoaded) return ALL
  const loaded = new Set(ops.map((op) => op.rowId))
  const kept = [...current.ids].filter((id) => !loaded.has(id))
  const changed =
    current.mode === 'include' ? checked : ops.filter((op) => !next[op.rowId])
  return {
    mode: current.mode,
    ids: new Set([...kept, ...changed.map((op) => op.rowId)]),
  }
}

export function useOpsSelection(
  draft: PublishSummary | null,
  readOnly = false,
) {
  const ops = draft?.ops ?? EMPTY_OPS
  const pendingCount = draft?.pendingCount ?? 0
  const [state, setState] = useState<SelectionState>(ALL)

  const selection = useMemo(() => {
    const map: RowSelectionState = {}
    for (const op of ops) {
      if (state.ids.has(op.rowId) === (state.mode === 'include')) {
        map[op.rowId] = true
      }
    }
    return map
  }, [ops, state])

  const allLoaded = ops.length >= pendingCount
  const onSelectionChange = useCallback(
    (next: RowSelectionState) =>
      setState((current) => nextSelection(current, ops, next, allLoaded)),
    [ops, allLoaded],
  )

  const listed = ops.filter((op) => state.ids.has(op.rowId)).length
  const selectedCount =
    state.mode === 'include' ? listed : pendingCount - listed

  const submission = useMemo<OpsSelection>(
    () =>
      state.mode === 'include'
        ? { opIds: [...state.ids], excludeOpIds: null }
        : {
            opIds: null,
            excludeOpIds: state.ids.size > 0 ? [...state.ids] : null,
          },
    [state],
  )

  return {
    ops,
    selectedCount,
    submission,
    selection: readOnly ? undefined : selection,
    onSelectionChange: readOnly ? undefined : onSelectionChange,
  }
}
