'use client'

import { type ReactNode, createContext, use } from 'react'

import type { ComponentRegistry, ResolveAction, SchemaRegistry } from '#cms'
import type { DocumentTypeRegistry } from '#schema'

export interface WorkspaceConfigValue {
  /** Schema-only registry, used to instantiate the Yjs-backed `PageDocument`. */
  schemaRegistry: SchemaRegistry
  componentRegistry: ComponentRegistry<SchemaRegistry>
  /** Optional registry of document-type schemas. When non-empty, top-level documents must pick a type at creation. */
  documentTypeRegistry?: DocumentTypeRegistry
  resolve?: ResolveAction
}

const WorkspaceConfigContext = createContext<WorkspaceConfigValue | null>(null)

export function useWorkspaceConfig() {
  const value = use(WorkspaceConfigContext)
  if (!value) {
    throw new Error(
      'useWorkspaceConfig must be used inside a WorkspaceConfigProvider — pass `schemaRegistry` + `componentRegistry` to <Main>.',
    )
  }
  return value
}

export function WorkspaceConfigProvider({
  value,
  children,
}: {
  value: WorkspaceConfigValue
  children: ReactNode
}) {
  return (
    <WorkspaceConfigContext value={value}>{children}</WorkspaceConfigContext>
  )
}
