'use client'

import { type ReactNode, useMemo } from 'react'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { collectionLabelResolver } from '#fields/collection-query/collection-labels.js'
import { fieldControls } from '#fields/controls/asset-controls'
import {
  CollectionLabelContext,
  CustomControlProvider,
  useCustomControlContext,
} from '#ui/form/json-form'

/**
 * Provides the custom controls available to editor forms: any controls from an
 * enclosing provider, the workspace's consumer-registered controls, and the
 * built-in `blocks:*` controls (built-ins win on name collision). Generated
 * collection controls take field labels from the workspace's collections.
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
  const collectionLabel = useMemo(
    () => collectionLabelResolver(collections ?? {}),
    [collections],
  )
  return (
    <CustomControlProvider controls={controls}>
      <CollectionLabelContext value={collectionLabel}>
        {children}
      </CollectionLabelContext>
    </CustomControlProvider>
  )
}
