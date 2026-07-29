'use client'

import { useCallback, useMemo, useState } from 'react'

import type { PublishOp, PublishSummary } from '#cms/publish'
import type { RowSelectionState } from '#ui/data-grid'

const EMPTY_OPS: never[] = []

export function pendingOps(draft: PublishSummary | null): PublishOp[] {
  return draft?.ops.filter((op) => op.status === 'pending') ?? EMPTY_OPS
}

export function useOpsSelection(
  draft: PublishSummary | null,
  readOnly = false,
) {
  const ops = useMemo(() => pendingOps(draft), [draft])

  const [deselected, setDeselected] = useState<Set<string>>(() => new Set())

  const { selection, selectedIds } = useMemo(() => {
    const map: RowSelectionState = {}
    const ids: string[] = []
    for (const op of ops) {
      if (deselected.has(op.rowId)) continue
      map[op.rowId] = true
      ids.push(op.rowId)
    }
    return { selection: map, selectedIds: ids }
  }, [ops, deselected])

  const onSelectionChange = useCallback(
    (next: RowSelectionState) => {
      setDeselected(() => {
        const d = new Set<string>()
        for (const op of ops) if (!next[op.rowId]) d.add(op.rowId)
        return d
      })
    },
    [ops],
  )

  return {
    ops,
    selectedIds,
    selection: readOnly ? undefined : selection,
    onSelectionChange: readOnly ? undefined : onSelectionChange,
  }
}
