import { useState } from 'react'

import { useStore } from 'zustand'
import { useShallow } from 'zustand/shallow'

import { createTreeStore } from './tree-store.js'

/** Creates the tree's store and selects the state and actions the tree renders with. */
export function useTreeStoreState(defaultExpandedIds?: string[]) {
  const [store] = useState(() => createTreeStore(defaultExpandedIds))
  const state = useStore(
    store,
    useShallow((s) => ({
      expandedIds: s.expandedIds,
      selectedId: s.selectedId,
      focusedId: s.focusedId,
      editingId: s.editingId,
      filterText: s.filterText,
      draggedId: s.draggedId,
    })),
  )
  const {
    expand,
    collapse,
    setSelectedId,
    setHoveredId,
    setFocusedId,
    setEditingId,
    setDragging,
  } = store.getState()
  return {
    store,
    ...state,
    expand,
    collapse,
    setSelectedId,
    setHoveredId,
    setFocusedId,
    setEditingId,
    setDragging,
  }
}
