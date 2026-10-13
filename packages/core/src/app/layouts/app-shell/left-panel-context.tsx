'use client'

import { type ReactNode, createContext, use } from 'react'

import { create } from 'zustand'

export type LeftPanelTab = 'tree' | 'pages' | 'symbols' | 'templates'

interface LeftPanelTabStore {
  activeTab: LeftPanelTab
  routeTab: LeftPanelTab | null
  setActiveTab: (tab: LeftPanelTab) => void
  followRoute: (routeTab: LeftPanelTab) => void
}

export const useLeftPanelTabStore = create<LeftPanelTabStore>((set) => ({
  activeTab: 'pages',
  routeTab: null,
  setActiveTab: (activeTab) => set({ activeTab }),
  followRoute: (routeTab) =>
    set((state) =>
      state.routeTab === routeTab ? state : { routeTab, activeTab: routeTab },
    ),
}))

export interface LeftPanelContextValue {
  activeTab: LeftPanelTab
  setActiveTab: (tab: LeftPanelTab) => void
}

const LeftPanelContext = createContext<LeftPanelContextValue | null>(null)

export function useLeftPanel() {
  const value = use(LeftPanelContext)
  if (!value) {
    throw new Error(
      'useLeftPanel must be used within an AppShellLeftPanel — its provider is set by the panel itself.',
    )
  }
  return value
}

export function LeftPanelProvider({
  value,
  children,
}: {
  value: LeftPanelContextValue
  children: ReactNode
}) {
  return <LeftPanelContext value={value}>{children}</LeftPanelContext>
}
