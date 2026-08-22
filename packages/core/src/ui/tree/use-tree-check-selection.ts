'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import type { TreeDataSource } from './tree-data-source.js'

import {
  type CheckState,
  computeStateMap,
  deriveLeafSet,
  getLeafDescendants,
  toCompactValue,
} from './check-selection-math.js'

export type { CheckState }

export interface UseTreeCheckSelectionOptions {
  /** Root node id of the tree (defaults to `'root'`). */
  rootId?: string
  /**
   * Controlled selection as a compact, top-most id list: a fully-checked parent
   * collapses its subtree to just the parent id.
   */
  value?: string[]
  /** Initial selection for uncontrolled usage (same compact, top-most shape as `value`). */
  defaultValue?: string[]
  /** Called with the next compact, top-most selection whenever it changes. */
  onValueChange?: (value: string[]) => void
}

export interface TreeCheckSelection {
  /** Resolve the check state of a node, derived from its descendants. */
  getState: (nodeId: string) => CheckState
  /** Toggle a node and cascade to all of its descendants. */
  toggle: (nodeId: string) => void
  /** Current compact, top-most selection. */
  value: string[]
  /** Clear the entire selection. */
  clear: () => void
}

/**
 * Manages checkbox selection over a `TreeDataSource`: cascades checks to all
 * descendants, derives parent/indeterminate states, and exposes the selection
 * as a compact, top-most id list. Selection logic lives entirely here, outside
 * the `Tree` component — wire it to a row via the Tree's `renderNodeLeading` slot.
 */
export function useTreeCheckSelection(
  dataSource: TreeDataSource,
  options: UseTreeCheckSelectionOptions = {},
) {
  const { rootId = 'root', value, defaultValue, onValueChange } = options
  const isControlled = value !== undefined

  const versionRef = useRef(0)
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!dataSource.subscribe) return () => {}
      return dataSource.subscribe(() => {
        versionRef.current++
        notify()
      })
    },
    [dataSource],
  )
  const getVersion = useCallback(() => versionRef.current, [])
  const structureVersion = useSyncExternalStore(
    subscribe,
    getVersion,
    getVersion,
  )

  const [uncontrolledLeaves, setUncontrolledLeaves] = useState(() =>
    deriveLeafSet(dataSource, defaultValue ?? []),
  )

  const source = isControlled ? value : uncontrolledLeaves

  const { leafSet, stateMap, compactValue } = useMemo(() => {
    // cache-bust when the mutable dataSource changes structure
    void structureVersion
    const nextLeafSet = Array.isArray(source)
      ? deriveLeafSet(dataSource, source)
      : source
    const nextStateMap = computeStateMap(dataSource, rootId, nextLeafSet)
    return {
      leafSet: nextLeafSet,
      stateMap: nextStateMap,
      compactValue: toCompactValue(nextStateMap, dataSource, rootId),
    }
  }, [source, dataSource, rootId, structureVersion])

  const leafSetRef = useRef(leafSet)
  useEffect(() => {
    leafSetRef.current = leafSet
  }, [leafSet])

  const commit = useCallback(
    (nextLeaves: Set<string>) => {
      if (!isControlled) {
        setUncontrolledLeaves(nextLeaves)
      }
      if (onValueChange) {
        const nextMap = computeStateMap(dataSource, rootId, nextLeaves)
        onValueChange(toCompactValue(nextMap, dataSource, rootId))
      }
    },
    [isControlled, onValueChange, dataSource, rootId],
  )

  const getState = useCallback(
    (nodeId: string) => stateMap.get(nodeId) ?? 'unchecked',
    [stateMap],
  )

  const toggle = useCallback(
    (nodeId: string) => {
      const turnOn = getState(nodeId) !== 'checked'
      const next = new Set(leafSetRef.current)
      for (const leaf of getLeafDescendants(dataSource, nodeId)) {
        if (turnOn) {
          next.add(leaf)
        } else {
          next.delete(leaf)
        }
      }
      commit(next)
    },
    [getState, dataSource, commit],
  )

  const clear = useCallback(() => commit(new Set()), [commit])

  return useMemo(
    () => ({ getState, toggle, value: compactValue, clear }),
    [getState, toggle, compactValue, clear],
  )
}
