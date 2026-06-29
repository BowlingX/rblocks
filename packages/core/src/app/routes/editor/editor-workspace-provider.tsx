'use client'

import { type ReactNode, useEffect, useState } from 'react'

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
import { type WorkspaceKind } from './use-workspace-kind.js'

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

  const [roomTarget, setRoomTarget] = useState<{
    treeRowId: string
    kind: WorkspaceKind
    documentId: string
    variantId: string
  } | null>(null)

  useEffect(() => {
    setRoomTarget((prev) => {
      if (treeRowId && kind && documentId && effectiveVariantId) {
        return { treeRowId, kind, documentId, variantId: effectiveVariantId }
      }
      return loading ? prev : null
    })
  }, [treeRowId, kind, documentId, effectiveVariantId, loading])

  const target =
    treeRowId && kind && documentId && effectiveVariantId
      ? { treeRowId, kind, documentId, variantId: effectiveVariantId }
      : loading
        ? roomTarget
        : null

  return (
    <DocumentVariants documentId={documentId}>
      {target ? (
        <DocumentRoomBoundary
          variantId={target.variantId}
          documentId={target.documentId}
          treeRowId={target.treeRowId}
          kind={target.kind}
          config={config}
        >
          {children}
        </DocumentRoomBoundary>
      ) : (
        children
      )}
    </DocumentVariants>
  )
}
