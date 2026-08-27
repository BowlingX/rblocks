'use client'

import { type PropsWithChildren, createContext, use } from 'react'

import type { ClientStaticRendererProps } from '@rblocks/core/cms/static'

/** What the renderer needs from the host app, plus where its editor lives. */
export interface McpAppConfig {
  renderer: Omit<
    ClientStaticRendererProps,
    'document' | 'onReadyChange' | 'onErrorChange'
  >
  /** Editor URL for the standalone hint, e.g. `/editor`. */
  editorUrl: string
  /** Where `createMcpAppVerifyHandler` is mounted, e.g. `/api/mcp-app/verify`. */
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
