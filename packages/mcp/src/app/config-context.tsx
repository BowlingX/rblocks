'use client'

import { type PropsWithChildren, createContext, use } from 'react'

import type { ClientStaticRendererProps } from '@rblocks/core/cms/static'

export interface McpAppConfig {
  renderer: Omit<
    ClientStaticRendererProps,
    'document' | 'onReadyChange' | 'onErrorChange'
  >
  editorUrl: string
  verifyUrl: string
}

const AppConfigContext = createContext<McpAppConfig | null>(null)

export function AppConfigProvider({
  value,
  children,
}: PropsWithChildren<{ value: McpAppConfig }>) {
  return <AppConfigContext value={value}>{children}</AppConfigContext>
}

export function useAppConfig() {
  const config = use(AppConfigContext)
  if (!config) throw new Error('useAppConfig must be used within McpApp')
  return config
}
