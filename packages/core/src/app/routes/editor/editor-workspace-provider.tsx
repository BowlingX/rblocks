'use client'

import { type ReactNode, useEffect, useState } from 'react'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { DocumentVariants } from '#cms/document-variants'

import { DocumentRoomBoundary } from './document-room-boundary.js'
import { useDocumentExistsGuard, useResolvedVariantId } from './guards/index.js'
import { useTreeNodeMeta } from './use-tree-node-meta.js'

interface Props {
  documentTreeId: string | null
  variantId: string | null
  children: ReactNode
}

export function EditorWorkspaceProvider({
  documentTreeId,
  variantId,
  children,
}: Props) {
  const config = useWorkspaceConfig()
  const { meta, loading } = useTreeNodeMeta(documentTreeId)
  const documentId = meta?.documentId ?? null

  useDocumentExistsGuard(documentTreeId)
  const effectiveVariantId = useResolvedVariantId({
    documentId,
    variantId,
    defaultVariantIdFromDb: meta?.defaultVariantIdFromDb ?? null,
  })

  const [roomTarget, setRoomTarget] = useState<{
    documentTreeId: string
    documentId: string
    variantId: string
  } | null>(null)

  useEffect(() => {
    setRoomTarget((prev) => {
      if (documentTreeId && documentId && effectiveVariantId) {
        return { documentTreeId, documentId, variantId: effectiveVariantId }
      }
      return loading ? prev : null
    })
  }, [documentTreeId, documentId, effectiveVariantId, loading])

  const target =
    documentTreeId && documentId && effectiveVariantId
      ? { documentTreeId, documentId, variantId: effectiveVariantId }
      : loading
        ? roomTarget
        : null

  return (
    <DocumentVariants documentId={documentId}>
      {target ? (
        <DocumentRoomBoundary
          variantId={target.variantId}
          documentId={target.documentId}
          documentTreeId={target.documentTreeId}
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
