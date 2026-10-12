'use client'

import { type ReactNode, useEffect, useMemo, useRef } from 'react'

import * as Y from 'yjs'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'

import { createExternalDataStore, createPageDocument } from '#cms'
import { useReferencesReady } from '#cms/assets/use-references-ready.js'
import { DocumentNavigation, DocumentTransitionEffects } from '#editor'
import { useDocumentSyncStore } from '#editor/document-sync-store.js'
import { CreateSymbolDialog } from '#editor/node-actions'
import { useCurrentRoomSynced } from '#sync/use-current-room-synced.js'

import { useAssetRecordRefresh } from './use-asset-record-refresh.js'
import { useCollectionFieldRefresh } from './use-collection-field-refresh.js'
import { useSymbolStackSync } from './use-symbol-stack-sync.js'
import { type WorkspaceKind } from './workspace-path.js'

interface Props {
  ydoc: Y.Doc
  treeRowId: string
  kind: WorkspaceKind
  documentId: string
  variantId: string
  config: WorkspaceConfigValue
  children: ReactNode
}

function useDocumentLifecycle(
  ready: boolean,
  documentId: string,
  variantId: string,
) {
  const hasEverSyncedRef = useRef(false)

  const setActiveDocumentId = useDocumentSyncStore((s) => s.setActiveDocumentId)
  const setActiveVariantId = useDocumentSyncStore((s) => s.setActiveVariantId)
  const setLifecycle = useDocumentSyncStore((s) => s.setLifecycle)

  useEffect(() => {
    if (ready) {
      hasEverSyncedRef.current = true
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
    ready,
    documentId,
    variantId,
    setActiveDocumentId,
    setActiveVariantId,
    setLifecycle,
  ])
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
  const currentRoomSynced = useCurrentRoomSynced(ydoc)

  const doc = useMemo(
    () =>
      createPageDocument({
        ydoc,
        registry: config.schemaRegistry,
        documentId,
        documentTypeRegistry: config.documentTypeRegistry,
      }),
    [ydoc, config.schemaRegistry, documentId, config.documentTypeRegistry],
  )

  const ready = useReferencesReady(currentRoomSynced ? doc : null)

  useDocumentLifecycle(ready, documentId, variantId)

  const { symbolStack, setSymbolStack, fallbackToBase } = useSymbolStackSync(
    treeRowId,
    kind,
  )

  const externalDataStore = useMemo(() => {
    if (!config.resolve) return
    return createExternalDataStore({
      doc,
      resolve: config.resolve,
      previews: config.previews,
    })
  }, [doc, config.resolve, config.previews])

  useAssetRecordRefresh(doc, externalDataStore)
  useCollectionFieldRefresh(externalDataStore, config.collections)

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
