'use client'

import { type ReactNode } from 'react'

import {
  type WorkspaceKind,
  OpenDocument,
  useDocumentTarget,
} from '#app/document-session'

import { useWorkspaceGuards } from './guards/index.js'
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
  const session = useDocumentTarget({ treeRowId, kind, variantId })
  useWorkspaceGuards(session, kind, variantId)

  return (
    <OpenDocument target={session.target}>
      <SyncedDocumentProviders>{children}</SyncedDocumentProviders>
    </OpenDocument>
  )
}
