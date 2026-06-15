'use client'

import { type ReactNode, createContext, use } from 'react'

export type LeftPanelTab = 'tree' | 'pages'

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
