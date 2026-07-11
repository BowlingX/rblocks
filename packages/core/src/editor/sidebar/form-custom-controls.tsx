'use client'

import { type ReactNode, useMemo } from 'react'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { builtinControls } from '#fields/controls'
import { assetControls } from '#fields/controls/asset-controls.js'
import {
  CustomControlProvider,
  useCustomControlContext,
} from '#ui/form/json-form'

/**
 * Provides the custom controls available to editor forms: any controls from an
 * enclosing provider, the workspace's consumer-registered controls, and the
 * built-in `blocks:*` controls (built-ins win on name collision).
 */
export function FormCustomControls({ children }: { children: ReactNode }) {
  const workspaceConfig = useOptionalWorkspaceConfig()
  const inherited = useCustomControlContext()
  const controls = useMemo(
    () => ({
      ...inherited,
      ...workspaceConfig?.customControls,
      ...builtinControls,
      ...assetControls,
    }),
    [inherited, workspaceConfig?.customControls],
  )
  return (
    <CustomControlProvider controls={controls}>
      {children}
    </CustomControlProvider>
  )
}
