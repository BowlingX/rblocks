'use client'

import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'

import { useHocuspocusEvent } from '@hocuspocus/provider-react'
import * as Y from 'yjs'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'

import { createExternalDataStore, createPageDocument } from '#cms'
import { DocumentNavigation, DocumentTransitionEffects } from '#editor'
import { useDocumentSyncStore } from '#editor/document-sync-store.js'
import { CreateSymbolDialog } from '#editor/node-actions'

import { useSymbolStackSync } from './use-symbol-stack-sync.js'
import { type WorkspaceKind } from './use-workspace-kind.js'

interface Props {
  ydoc: Y.Doc
  treeRowId: string
  kind: WorkspaceKind
  documentId: string
  variantId: string
  config: WorkspaceConfigValue
  children: ReactNode
}

export function SyncedDocumentProviders({
  ydoc,
  treeRowId,
  kind,
  documentId,
  variantId,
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
  const setActiveVariantId = useDocumentSyncStore((s) => s.setActiveVariantId)
  const setLifecycle = useDocumentSyncStore((s) => s.setLifecycle)

  useEffect(() => {
    if (currentRoomSynced) {
      setLifecycle('ready')
    } else {
      setLifecycle(hasEverSyncedRef.current ? 'switching' : 'loading')
    }
    setActiveDocumentId(documentId)
    setActiveVariantId(variantId)
    return () => {
      setActiveDocumentId(null)
      setActiveVariantId(null)
    }
  }, [
    currentRoomSynced,
    documentId,
    variantId,
    setActiveDocumentId,
    setActiveVariantId,
    setLifecycle,
  ])

  const { symbolStack, setSymbolStack, fallbackToBase } = useSymbolStackSync(
    treeRowId,
    kind,
  )

  const doc = useMemo(
    () =>
      createPageDocument({ ydoc, registry: config.schemaRegistry, documentId }),
    [ydoc, config.schemaRegistry, documentId],
  )

  const externalDataStore = useMemo(() => {
    if (!config.resolve) return
    return createExternalDataStore({
      doc,
      resolve: config.resolve,
      previews: config.previews,
    })
  }, [doc, config.resolve, config.previews])

  return (
    <DocumentNavigation
      doc={doc}
      registry={config.componentRegistry}
      externalDataStore={externalDataStore}
      symbolStack={symbolStack}
      onSymbolStackChange={setSymbolStack}
      onActivePathSymbolRemoved={fallbackToBase}
    >
      <DocumentTransitionEffects />
      {children}
      <CreateSymbolDialog />
    </DocumentNavigation>
  )
}
