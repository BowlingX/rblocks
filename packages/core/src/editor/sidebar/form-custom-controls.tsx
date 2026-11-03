'use client'

import { type ReactNode, useMemo } from 'react'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { fieldControls } from '#fields/controls/asset-controls'
import {
  CustomControlProvider,
  FieldLabelContext,
  useCustomControlContext,
} from '#ui/form/json-form'

import { useWorkspaceFieldLabel } from './use-workspace-field-label.js'

/**
 * Provides the custom controls available to editor forms: any controls from an
 * enclosing provider, the workspace's consumer-registered controls, and the
 * built-in `blocks:*` controls (built-ins win on name collision). Generated
 * list controls take field labels from the workspace's collections and
 * document types.
 */
export function FormCustomControls({ children }: { children: ReactNode }) {
  const workspaceConfig = useOptionalWorkspaceConfig()
  const inherited = useCustomControlContext()
  const controls = useMemo(
    () => ({
      ...inherited,
      ...workspaceConfig?.customControls,
      ...fieldControls,
    }),
    [inherited, workspaceConfig?.customControls],
  )
  const fieldLabel = useWorkspaceFieldLabel()
  return (
    <CustomControlProvider controls={controls}>
      <FieldLabelContext value={fieldLabel}>{children}</FieldLabelContext>
    </CustomControlProvider>
  )
}
