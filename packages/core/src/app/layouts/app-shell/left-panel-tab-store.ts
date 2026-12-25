import { create } from 'zustand'

import type { WorkspaceKind } from '#app/routes/editor/workspace-path.js'

interface LeftPanelTabStore {
  /** The kind of documents the panel lists. */
  activeTab: WorkspaceKind
  routeTab: WorkspaceKind | null
  setActiveTab: (tab: WorkspaceKind) => void
  followRoute: (routeTab: WorkspaceKind) => void
}

export const useLeftPanelTabStore = create<LeftPanelTabStore>((set) => ({
  activeTab: 'document',
  routeTab: null,
  setActiveTab: (activeTab) => set({ activeTab }),
  followRoute: (routeTab) =>
    set((state) =>
      state.routeTab === routeTab ? state : { routeTab, activeTab: routeTab },
    ),
}))
