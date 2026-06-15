'use client'

import { useCallback } from 'react'

import { create } from 'zustand'

interface WorkspaceTreeStore {
  entries: Map<string, Set<string>>
  setExpandedIds: (key: string, expandedIds: Set<string>) => void
}

const useStore = create<WorkspaceTreeStore>((set) => ({
  entries: new Map(),
  setExpandedIds: (key, expandedIds) =>
    set((state) => {
      if (state.entries.get(key) === expandedIds) return state
      return {
        entries: new Map([...state.entries, [key, expandedIds]]),
      }
    }),
}))

const EMPTY_EXPANDED: Set<string> = new Set()

/**
 * Workspace `DocumentTree` UI state. Keeps track of expanded document ids.
 */
export function useWorkspaceTreeState() {
  const expandedIds =
    useStore((s) => s.entries.get('default')) ?? EMPTY_EXPANDED
  const setExpandedIdsRaw = useStore((s) => s.setExpandedIds)
  const setExpandedIds = useCallback(
    (next: Set<string>) => setExpandedIdsRaw('default', next),
    [setExpandedIdsRaw],
  )
  return { expandedIds, setExpandedIds }
}
