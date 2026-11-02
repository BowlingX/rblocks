'use client'

import { type ReactNode } from 'react'

import {
  type WorkspaceKind,
  OpenDocument,
  useDocumentTarget,
} from '#app/document-session'

import {
  useDocumentContentRestoredGuard,
  useTreeNodeExistsGuard,
  useVariantSearchParam,
} from './guards/index.js'
import { SyncedDocumentProviders } from './synced-document-providers.js'

interface Props {
  treeRowId: string | null
  kind: WorkspaceKind | null
  variantId: string | null
  children: ReactNode
}

export function EditorWorkspaceProvider({
  treeRowId,
  kind,
  variantId,
  children,
}: Props) {
  const { status, target, error, removed } = useDocumentTarget({
    treeRowId,
    kind,
    variantId,
  })
  const openTarget = status === 'open' ? target : null

  useTreeNodeExistsGuard(kind, removed || status === 'missing')
  useVariantSearchParam(openTarget?.variantId ?? null, variantId)
  useDocumentContentRestoredGuard(openTarget)
  if (status === 'error') throw error

  return (
    <OpenDocument target={target}>
      <SyncedDocumentProviders>{children}</SyncedDocumentProviders>
    </OpenDocument>
  )
}
