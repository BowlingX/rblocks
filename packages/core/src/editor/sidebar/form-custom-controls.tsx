'use client'

import { type ReactNode, useMemo } from 'react'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { fieldControls } from '#fields/controls/asset-controls'
import { fieldLabelResolver } from '#fields/list-field/field-labels.js'
import {
  CustomControlProvider,
  FieldLabelContext,
  useCustomControlContext,
} from '#ui/form/json-form'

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
  const collections = workspaceConfig?.collections
  const documentTypes = workspaceConfig?.documentTypeRegistry
  const fieldLabel = useMemo(
    () =>
      fieldLabelResolver({
        collections: collections ?? {},
        documentTypes: documentTypes ?? {},
      }),
    [collections, documentTypes],
  )
  return (
    <CustomControlProvider controls={controls}>
      <FieldLabelContext value={fieldLabel}>{children}</FieldLabelContext>
    </CustomControlProvider>
  )
}
