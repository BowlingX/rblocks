'use client'

import { type ReactNode, useEffect, useMemo, useRef } from 'react'

import * as Y from 'yjs'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'

import { scheduleAfterDomUpdate } from '#editor/utils.js'
import { DocumentRoom } from '#sync/document-room.jsx'

import { SyncedDocumentProviders } from './synced-document-providers.js'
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
  const ydoc = useMemo(() => {
    void variantId
    return new Y.Doc()
  }, [variantId])

  const cancelDestroyRef = useRef<(() => void) | null>(null)
  useEffect(() => {
    cancelDestroyRef.current?.()
    cancelDestroyRef.current = null
    return () => {
      cancelDestroyRef.current = scheduleAfterDomUpdate(() => ydoc.destroy())
    }
  }, [ydoc])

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
