'use client'

import { type ReactNode } from 'react'

import { OpenDocument, useDocumentTarget } from '#app/document-session'
import { DocumentVariants } from '#cms/document-variants'

import {
  useDocumentContentRestoredGuard,
  useTreeNodeExistsGuard,
  useVariantSearchParam,
  useWorkspaceNotFoundGuard,
} from './guards/index.js'
import { OpenTargetContext } from './open-target.js'
import { SyncedDocumentProviders } from './synced-document-providers.js'
import { useHeldTarget } from './use-held-target.js'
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
  const {
    target: current,
    documentId,
    loading,
    error,
  } = useDocumentTarget({ treeRowId, kind, variantId })
  const openedVariantId = current?.variantId ?? null

  useTreeNodeExistsGuard(treeRowId, kind)
  useWorkspaceNotFoundGuard(
    treeRowId,
    kind,
    documentId,
    loading || error !== undefined,
  )
  useVariantSearchParam(openedVariantId, variantId)
  useDocumentContentRestoredGuard({ documentId, variantId: openedVariantId })

  const target = useHeldTarget(current, { treeRowId, kind, loading, error })

  return (
    <DocumentVariants documentId={documentId}>
      <OpenTargetContext value={target}>
        <OpenDocument target={target}>
          <SyncedDocumentProviders>{children}</SyncedDocumentProviders>
        </OpenDocument>
      </OpenTargetContext>
    </DocumentVariants>
  )
}
