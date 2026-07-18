'use client'

import { type ReactNode } from 'react'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'

import { DocumentRoom } from '#sync/document-room.jsx'

import { SyncedDocumentProviders } from './synced-document-providers.js'
import { useVariantYdoc } from './use-variant-ydoc.js'
import { type WorkspaceKind } from './use-workspace-kind.js'

interface Props {
  variantId: string
  documentId: string
  treeRowId: string
  kind: WorkspaceKind
  config: WorkspaceConfigValue
  children: ReactNode
}

export function DocumentRoomBoundary({
  variantId,
  documentId,
  treeRowId,
  kind,
  config,
  children,
}: Props) {
  const ydoc = useVariantYdoc(variantId)

  return (
    <DocumentRoom id={variantId} document={ydoc}>
      <SyncedDocumentProviders
        ydoc={ydoc}
        treeRowId={treeRowId}
        kind={kind}
        documentId={documentId}
        variantId={variantId}
        config={config}
      >
        {children}
      </SyncedDocumentProviders>
    </DocumentRoom>
  )
}
