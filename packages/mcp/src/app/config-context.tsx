'use client'

import { type PropsWithChildren, createContext, use } from 'react'

import type { RegistryInput } from '@rblocks/core/app/registry'
import type { ComponentRegistry } from '@rblocks/core/cms'
import type { ClientStaticRendererProps } from '@rblocks/core/cms/static'

export interface McpAppConfig {
  renderer: Pick<
    ClientStaticRendererProps,
    'resolve' | 'resolveDocumentHref'
  > & {
    /** Factories resolve with the host's locale. */
    registry: RegistryInput<ComponentRegistry>
  }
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
