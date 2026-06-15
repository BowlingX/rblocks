'use client'

import { type ReactNode, useEffect, useMemo, useRef } from 'react'

import * as Y from 'yjs'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'

import { scheduleAfterDomUpdate } from '#editor/utils.js'
import { DocumentRoom } from '#sync/document-room.jsx'

import { SyncedDocumentProviders } from './synced-document-providers.js'

interface Props {
  variantId: string
  documentId: string
  documentTreeId: string
  config: WorkspaceConfigValue
  children: ReactNode
}

export function DocumentRoomBoundary({
  variantId,
  documentId,
  documentTreeId,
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
        documentTreeId={documentTreeId}
        documentId={documentId}
        config={config}
      >
        {children}
      </SyncedDocumentProviders>
    </DocumentRoom>
  )
}
