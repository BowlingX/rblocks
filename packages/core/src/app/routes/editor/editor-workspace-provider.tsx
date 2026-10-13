'use client'

import { type ReactNode, useMemo, useState } from 'react'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { DocumentVariants } from '#cms/document-variants'

import { DocumentRoomBoundary } from './document-room-boundary.js'
import {
  useDocumentContentRestoredGuard,
  useResolvedVariantId,
  useTreeNodeExistsGuard,
  useWorkspaceNotFoundGuard,
} from './guards/index.js'
import { useTreeNodeMeta } from './use-tree-node-meta.js'
import { type DocumentTarget, type WorkspaceKind } from './workspace-path.js'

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
  const config = useWorkspaceConfig()
  const { meta, loading } = useTreeNodeMeta(treeRowId, kind)
  const documentId = meta?.documentId ?? null

  useTreeNodeExistsGuard(treeRowId, kind)
  useWorkspaceNotFoundGuard(treeRowId, kind, documentId, loading)
  const effectiveVariantId = useResolvedVariantId({
    documentId,
    variantId,
    defaultVariantIdFromDb: meta?.defaultVariantIdFromDb ?? null,
  })

  useDocumentContentRestoredGuard({
    documentId,
    variantId: effectiveVariantId,
  })

  const current = useMemo(
    () =>
      treeRowId && kind && documentId && effectiveVariantId
        ? { treeRowId, kind, documentId, variantId: effectiveVariantId }
        : null,
    [treeRowId, kind, documentId, effectiveVariantId],
  )
  const [heldTarget, setHeldTarget] = useState<DocumentTarget | null>(null)
  const target = current ?? (loading ? heldTarget : null)
  if (target !== heldTarget) setHeldTarget(target)

  return (
    <DocumentVariants documentId={documentId}>
      <DocumentRoomBoundary target={target} config={config}>
        {children}
      </DocumentRoomBoundary>
    </DocumentVariants>
  )
}
