'use client'

import { useCallback, useMemo, useState } from 'react'

import type { CheckState } from './check-selection-math.js'

export interface UseTreeIndependentSelectionOptions {
  /** Controlled selection: exactly the checked node ids, in selection order. */
  value?: string[]
  /** Initial selection for uncontrolled usage. */
  defaultValue?: string[]
  /** Called with the next selection whenever it changes. */
  onValueChange?: (value: string[]) => void
}

export interface TreeIndependentSelection {
  /** Resolve the check state of a node; never `indeterminate`. */
  getState: (nodeId: string) => CheckState
  /** Toggle a single node without affecting ancestors or descendants. */
  toggle: (nodeId: string) => void
  /** Current selection: exactly the checked node ids, in selection order. */
  value: string[]
  /** Clear the entire selection. */
  clear: () => void
}

/**
 * Flat checkbox selection over tree rows: each node toggles independently,
 * nothing cascades, and the value is exactly the checked ids. Ids missing from
 * the rendered tree stay in the value untouched, so persisted selections survive
 * structure changes. Counterpart to the cascading `useTreeCheckSelection`.
 */
export function useTreeIndependentSelection(
  options: UseTreeIndependentSelectionOptions = {},
): TreeIndependentSelection {
  const { value, defaultValue, onValueChange } = options
  const isControlled = value !== undefined

  const [uncontrolled, setUncontrolled] = useState<string[]>(
    () => defaultValue ?? [],
  )
  const current = isControlled ? value : uncontrolled
  const selectedSet = useMemo(() => new Set(current), [current])

  const commit = useCallback(
    (next: string[]) => {
      if (!isControlled) {
        setUncontrolled(next)
      }
      onValueChange?.(next)
    },
    [isControlled, onValueChange],
  )

  const getState = useCallback(
    (nodeId: string): CheckState =>
      selectedSet.has(nodeId) ? 'checked' : 'unchecked',
    [selectedSet],
  )

  const toggle = useCallback(
    (nodeId: string) => {
      commit(
        selectedSet.has(nodeId)
          ? current.filter((id) => id !== nodeId)
          : [...current, nodeId],
      )
    },
    [selectedSet, current, commit],
  )

  const clear = useCallback(() => commit([]), [commit])

  return useMemo(
    () => ({ getState, toggle, value: current, clear }),
    [getState, toggle, current, clear],
  )
}
