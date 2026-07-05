import { createStore } from 'zustand'

import { setsEqual } from './set-equals.js'

export interface TreeState {
  /** Set of expanded node IDs */
  expandedIds: Set<string>
  /** Currently selected node ID */
  selectedId: string | null
  /** Currently hovered node ID */
  hoveredId: string | null
  /** Currently focused node ID (keyboard navigation) */
  focusedId: string | null
  /** Node currently being renamed inline, if any */
  editingId: string | null
  /** Search/filter text */
  filterText: string
  /** Whether user is currently dragging */
  isDragging: boolean
  /** ID of node being dragged */
  draggedId: string | null
}

export interface TreeActions {
  /** Toggle expand state of a node */
  toggleExpanded: (nodeId: string) => void
  /** Set multiple nodes as expanded */
  setExpanded: (nodeIds: string[]) => void
  /** Expand a single node */
  expand: (nodeId: string) => void
  /** Collapse a single node */
  collapse: (nodeId: string) => void
  /** Expand all ancestors of a node */
  expandAncestors: (nodeIds: string[]) => void
  /** Set selected node */
  setSelectedId: (nodeId: string | null) => void
  /** Set hovered node */
  setHoveredId: (nodeId: string | null) => void
  /** Set focused node */
  setFocusedId: (nodeId: string | null) => void
  /** Start inline-renaming a node (or clear with null) */
  setEditingId: (nodeId: string | null) => void
  /** Set filter text */
  setFilterText: (text: string) => void
  /** Set dragging state */
  setDragging: (isDragging: boolean, draggedId: string | null) => void
  /** Reset all state */
  reset: () => void
}

export type TreeStore = TreeState & TreeActions

const initialState: TreeState = {
  expandedIds: new Set<string>(),
  selectedId: null,
  hoveredId: null,
  focusedId: null,
  editingId: null,
  filterText: '',
  isDragging: false,
  draggedId: null,
}

export function createTreeStore(defaultExpandedIds?: string[]) {
  return createStore<TreeStore>((set) => ({
    ...initialState,
    expandedIds: new Set(defaultExpandedIds ?? []),

    toggleExpanded: (nodeId) =>
      set((state) => {
        const newSet = new Set(state.expandedIds)
        if (newSet.has(nodeId)) {
          newSet.delete(nodeId)
        } else {
          newSet.add(nodeId)
        }
        return { expandedIds: newSet }
      }),

    setExpanded: (nodeIds) =>
      set((state) => {
        const newSet = new Set(nodeIds)
        if (setsEqual(newSet, state.expandedIds)) return state
        return { expandedIds: newSet }
      }),

    expand: (nodeId) =>
      set((state) => {
        if (state.expandedIds.has(nodeId)) return state
        return { expandedIds: new Set([...state.expandedIds, nodeId]) }
      }),

    collapse: (nodeId) =>
      set((state) => {
        if (!state.expandedIds.has(nodeId)) return state
        const newSet = new Set(state.expandedIds)
        newSet.delete(nodeId)
        return { expandedIds: newSet }
      }),

    expandAncestors: (nodeIds) =>
      set((state) => {
        if (nodeIds.every((id) => state.expandedIds.has(id))) return state
        const newSet = new Set(state.expandedIds)
        for (const id of nodeIds) {
          newSet.add(id)
        }
        return { expandedIds: newSet }
      }),

    setSelectedId: (nodeId) =>
      set(() => ({
        selectedId: nodeId,
        focusedId: nodeId,
      })),

    setHoveredId: (nodeId) =>
      set(() => ({
        hoveredId: nodeId,
      })),

    setFocusedId: (nodeId) =>
      set(() => ({
        focusedId: nodeId,
      })),

    setEditingId: (nodeId) =>
      set(() => ({
        editingId: nodeId,
      })),

    setFilterText: (text) =>
      set(() => ({
        filterText: text,
      })),

    setDragging: (isDragging, draggedId) =>
      set(() => ({
        isDragging,
        draggedId,
      })),

    reset: () => set(() => ({ ...initialState })),
  }))
}

export type TreeStoreApi = ReturnType<typeof createTreeStore>
