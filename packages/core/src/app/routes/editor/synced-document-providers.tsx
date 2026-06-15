'use client'

import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'

import { useHocuspocusEvent } from '@hocuspocus/provider-react'
import * as Y from 'yjs'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'

import { createExternalDataStore, createPageDocument } from '#cms'
import {
  DocumentNavigation,
  DocumentTransitionEffects,
  UndoManagerProvider,
} from '#editor'
import { useDocumentSyncStore } from '#editor/document-sync-store.js'
import { CreateSymbolDialog } from '#editor/node-actions'

import { useSymbolStackSync } from './use-symbol-stack-sync.js'

interface Props {
  ydoc: Y.Doc
  documentTreeId: string
  documentId: string
  config: WorkspaceConfigValue
  children: ReactNode
}

export function SyncedDocumentProviders({
  ydoc,
  documentTreeId,
  documentId,
  config,
  children,
}: Props) {
  const [currentRoomSynced, setCurrentRoomSynced] = useState(false)
  useHocuspocusEvent('synced', () => setCurrentRoomSynced(true))

  useEffect(() => {
    setCurrentRoomSynced(false)
  }, [ydoc])

  const hasEverSyncedRef = useRef(false)
  if (currentRoomSynced) hasEverSyncedRef.current = true

  const setActiveDocumentId = useDocumentSyncStore((s) => s.setActiveDocumentId)
  const setLifecycle = useDocumentSyncStore((s) => s.setLifecycle)

  useEffect(() => {
    if (currentRoomSynced) {
      setLifecycle('ready')
    } else {
      setLifecycle(hasEverSyncedRef.current ? 'switching' : 'loading')
    }
    setActiveDocumentId(documentId)
    return () => setActiveDocumentId(null)
  }, [currentRoomSynced, documentId, setActiveDocumentId, setLifecycle])

  const { symbolStack, setSymbolStack } = useSymbolStackSync(documentTreeId)

  const doc = useMemo(
    () => createPageDocument({ ydoc, registry: config.schemaRegistry }),
    [ydoc, config.schemaRegistry],
  )

  const externalDataStore = useMemo(() => {
    if (!config.resolve) return
    return createExternalDataStore({ doc, resolve: config.resolve })
  }, [doc, config.resolve])

  return (
    <DocumentNavigation
      doc={doc}
      registry={config.componentRegistry}
      externalDataStore={externalDataStore}
      symbolStack={symbolStack}
      onSymbolStackChange={setSymbolStack}
    >
      <UndoManagerProvider undoManager={doc.undoManager}>
        <DocumentTransitionEffects />
        {children}
        <CreateSymbolDialog />
      </UndoManagerProvider>
    </DocumentNavigation>
  )
}
