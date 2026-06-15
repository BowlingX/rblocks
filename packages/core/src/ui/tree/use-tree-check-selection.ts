'use client'

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import type { TreeDataSource } from './tree-data-source.js'

export type CheckState = 'checked' | 'unchecked' | 'indeterminate'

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

function getLeafDescendants(
  dataSource: TreeDataSource,
  nodeId: string,
): string[] {
  const children = dataSource.getChildren(nodeId)
  if (children.length === 0) {
    return [nodeId]
  }
  const leaves: string[] = []
  const seen = new Set<string>()
  const stack = [...children]
  while (stack.length > 0) {
    const current = stack.pop()
    if (current === undefined || seen.has(current)) continue
    seen.add(current)
    const currentChildren = dataSource.getChildren(current)
    if (currentChildren.length === 0) {
      leaves.push(current)
    } else {
      stack.push(...currentChildren)
    }
  }
  return leaves
}

function combineChildStates(states: readonly CheckState[]): CheckState {
  let allChecked = true
  let anyActive = false
  for (const state of states) {
    if (state !== 'checked') allChecked = false
    if (state !== 'unchecked') anyActive = true
  }
  if (allChecked) return 'checked'
  return anyActive ? 'indeterminate' : 'unchecked'
}

function computeStateMap(
  dataSource: TreeDataSource,
  rootId: string,
  checkedLeaves: ReadonlySet<string>,
): Map<string, CheckState> {
  const map = new Map<string, CheckState>()
  const seen = new Set<string>()

  function visit(nodeId: string): CheckState {
    if (seen.has(nodeId)) {
      return map.get(nodeId) ?? 'unchecked'
    }
    seen.add(nodeId)

    const children = dataSource.getChildren(nodeId)
    const state: CheckState =
      children.length === 0
        ? checkedLeaves.has(nodeId)
          ? 'checked'
          : 'unchecked'
        : combineChildStates(children.map((childId) => visit(childId)))

    map.set(nodeId, state)
    return state
  }

  for (const childId of dataSource.getChildren(rootId)) {
    visit(childId)
  }
  return map
}

function toCompactValue(
  stateMap: Map<string, CheckState>,
  dataSource: TreeDataSource,
  rootId: string,
): string[] {
  const result: string[] = []
  for (const [nodeId, state] of stateMap) {
    if (state !== 'checked') continue
    const parentId = dataSource.getParent(nodeId)
    const parentChecked =
      parentId !== null &&
      parentId !== rootId &&
      stateMap.get(parentId) === 'checked'
    if (!parentChecked) {
      result.push(nodeId)
    }
  }
  return result
}

function deriveLeafSet(
  dataSource: TreeDataSource,
  ids: readonly string[],
): Set<string> {
  const leaves = new Set<string>()
  for (const id of ids) {
    for (const leaf of getLeafDescendants(dataSource, id)) {
      leaves.add(leaf)
    }
  }
  return leaves
}

interface DerivedCache {
  source: readonly string[] | ReadonlySet<string>
  dataSource: TreeDataSource
  rootId: string
  version: number
  leafSet: Set<string>
  stateMap: Map<string, CheckState>
  compactValue: string[]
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
): TreeCheckSelection {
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
  const cacheRef = useRef<DerivedCache | null>(null)

  const cached = cacheRef.current
  let entry: DerivedCache
  if (
    cached === null ||
    cached.source !== source ||
    cached.dataSource !== dataSource ||
    cached.rootId !== rootId ||
    cached.version !== structureVersion
  ) {
    const nextLeafSet = isControlled
      ? deriveLeafSet(dataSource, value)
      : uncontrolledLeaves
    const nextStateMap = computeStateMap(dataSource, rootId, nextLeafSet)
    entry = {
      source,
      dataSource,
      rootId,
      version: structureVersion,
      leafSet: nextLeafSet,
      stateMap: nextStateMap,
      compactValue: toCompactValue(nextStateMap, dataSource, rootId),
    }
    cacheRef.current = entry
  } else {
    entry = cached
  }
  const { leafSet, stateMap, compactValue } = entry

  const leafSetRef = useRef(leafSet)
  leafSetRef.current = leafSet
  const stateMapRef = useRef(stateMap)
  stateMapRef.current = stateMap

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
    (nodeId: string): CheckState =>
      stateMapRef.current.get(nodeId) ?? 'unchecked',
    [],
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
