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

/** The open target survives a reload or a failed node query; a failure with nothing to show reaches the route error boundary. */
function useHeldTarget(
  current: DocumentTarget | null,
  unsettled: boolean,
  error: Error | undefined,
) {
  const [heldTarget, setHeldTarget] = useState<DocumentTarget | null>(null)
  const target = current ?? (unsettled ? heldTarget : null)
  if (target !== heldTarget) setHeldTarget(target)
  if (error && !target) throw error
  return target
}

export function EditorWorkspaceProvider({
  treeRowId,
  kind,
  variantId,
  children,
}: Props) {
  const config = useWorkspaceConfig()
  const { meta, loading, error } = useTreeNodeMeta(treeRowId, kind)
  const documentId = meta?.documentId ?? null
  const unsettled = loading || error !== undefined

  useTreeNodeExistsGuard(treeRowId, kind)
  useWorkspaceNotFoundGuard(treeRowId, kind, documentId, unsettled)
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
  const target = useHeldTarget(current, unsettled, error)

  return (
    <DocumentVariants documentId={documentId}>
      <DocumentRoomBoundary target={target} config={config}>
        {children}
      </DocumentRoomBoundary>
    </DocumentVariants>
  )
}
