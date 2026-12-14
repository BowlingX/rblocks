import { createStore } from 'zustand/vanilla'

export interface SelectionState {
  /** The selected nodes, in the order they were selected. */
  nodeIds: readonly string[]
  /** The node under the pointer, with pointer input. */
  pointerNodeId: string | null
  /** The node native highlights, e.g. under an outline row. */
  highlightNodeId: string | null
  /** False while native pauses pointer hover. */
  hoverEnabled: boolean
  /** False once native saw the pointer leave the canvas. */
  pointerInside: boolean
}

export function createSelectionStore() {
  return createStore<SelectionState>()(() => ({
    nodeIds: [],
    pointerNodeId: null,
    highlightNodeId: null,
    hoverEnabled: true,
    pointerInside: true,
  }))
}

export type SelectionStore = ReturnType<typeof createSelectionStore>

/** The node hover shows: native's highlight, else the one under the pointer while hover is on. */
export function hoveredNodeId({
  highlightNodeId,
  hoverEnabled,
  pointerNodeId,
}: SelectionState) {
  return highlightNodeId ?? (hoverEnabled ? pointerNodeId : null)
}

/** The selection after pointing at `hit`: just it, or with `extend` it toggles in the selection. */
export function selectionAfterHit(
  current: readonly string[],
  hit: string | null,
  extend: boolean,
): readonly string[] {
  if (!extend) return hit ? [hit] : []
  if (!hit) return current
  return current.includes(hit)
    ? current.filter((nodeId) => nodeId !== hit)
    : [...current, hit]
}

function sameIds(a: readonly string[], b: readonly string[]) {
  return (
    a.length === b.length && a.every((nodeId, index) => nodeId === b[index])
  )
}

/** Selects `nodeIds` once each, in order; leaves the store alone when nothing changes. */
export function selectNodes(store: SelectionStore, nodeIds: readonly string[]) {
  const next = [...new Set(nodeIds)]
  if (sameIds(store.getState().nodeIds, next)) return
  store.setState({ nodeIds: next })
}

/** Updates the hover fields that differ from `hover`. */
export function setHover(
  store: SelectionStore,
  hover: Partial<Omit<SelectionState, 'nodeIds'>>,
) {
  const state = store.getState()
  const changed = Object.entries(hover).some(
    ([key, value]) => state[key as keyof typeof hover] !== value,
  )
  if (changed) store.setState(hover)
}

/** Drops the nodes `exists` rejects from the selection and the hover. */
export function pruneSelection(
  store: SelectionStore,
  exists: (nodeId: string) => boolean,
) {
  const state = store.getState()
  const alive = (nodeId: string | null) =>
    nodeId !== null && exists(nodeId) ? nodeId : null
  selectNodes(store, state.nodeIds.filter(exists))
  setHover(store, {
    pointerNodeId: alive(state.pointerNodeId),
    highlightNodeId: alive(state.highlightNodeId),
  })
}
