'use client'

import { type ReactNode, useMemo } from 'react'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { DocumentVariants } from '#cms/document-variants'

import { DocumentRoomBoundary } from './document-room-boundary.js'
import {
  useDocumentContentRestoredGuard,
  useResolvedVariantId,
  useTreeNodeExistsGuard,
  useWorkspaceNotFoundGuard,
} from './guards/index.js'
import { OpenTargetContext } from './open-target.js'
import { useHeldTarget } from './use-held-target.js'
import { useTreeNodeMeta } from './use-tree-node-meta.js'
import { type WorkspaceKind } from './workspace-path.js'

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
  const target = useHeldTarget(current, { treeRowId, kind, loading, error })

  return (
    <DocumentVariants documentId={documentId}>
      <OpenTargetContext value={target}>
        <DocumentRoomBoundary target={target} config={config}>
          {children}
        </DocumentRoomBoundary>
      </OpenTargetContext>
    </DocumentVariants>
  )
}
