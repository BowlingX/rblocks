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
