'use client'

import { useCallback } from 'react'

import { create } from 'zustand'

interface WorkspaceTreeStore {
  entries: Map<string, Set<string>>
  activeIds: Map<string, string | null>
  setExpandedIds: (key: string, expandedIds: Set<string>) => void
  setActiveId: (key: string, activeId: string | null) => void
}

const useStore = create<WorkspaceTreeStore>((set) => ({
  entries: new Map(),
  activeIds: new Map(),
  setExpandedIds: (key, expandedIds) =>
    set((state) => {
      if (state.entries.get(key) === expandedIds) return state
      return {
        entries: new Map([...state.entries, [key, expandedIds]]),
      }
    }),
  setActiveId: (key, activeId) =>
    set((state) => {
      if (state.activeIds.get(key) === activeId) return state
      return { activeIds: new Map([...state.activeIds, [key, activeId]]) }
    }),
}))

const EMPTY_EXPANDED: Set<string> = new Set()

/**
 * Persistent expand state for a workspace tree, scoped by `key` so the
 * document, symbol, and template trees keep independent expansion.
 */
export function useWorkspaceTreeState(key = 'documents') {
  const expandedIds = useStore((s) => s.entries.get(key)) ?? EMPTY_EXPANDED
  const setExpandedIdsRaw = useStore((s) => s.setExpandedIds)
  const setExpandedIds = useCallback(
    (next: Set<string>) => setExpandedIdsRaw(key, next),
    [setExpandedIdsRaw, key],
  )
  return { expandedIds, setExpandedIds }
}

/** The row last clicked in a workspace tree, folders included; create forms place new nodes next to it. */
export function useWorkspaceTreeActiveId(key: string) {
  const activeId = useStore((s) => s.activeIds.get(key)) ?? null
  const setActiveIdRaw = useStore((s) => s.setActiveId)
  const setActiveId = useCallback(
    (next: string | null) => setActiveIdRaw(key, next),
    [setActiveIdRaw, key],
  )
  return { activeId, setActiveId }
}
