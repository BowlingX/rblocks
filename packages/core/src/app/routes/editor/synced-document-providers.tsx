'use client'

import { type ReactNode, useEffect, useMemo, useRef } from 'react'

import * as Y from 'yjs'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'

import {
  type ExternalDataStore,
  type PageDocument,
  type SchemaRegistry,
  createExternalDataStore,
  createPageDocument,
} from '#cms'
import { useReferencesReady } from '#cms/assets/use-references-ready.js'
import { DocumentNavigation, DocumentTransitionEffects } from '#editor'
import { useDocumentSyncStore } from '#editor/document-sync-store.js'
import { CreateSymbolDialog } from '#editor/node-actions'
import { useCurrentRoomSynced } from '#sync/use-current-room-synced.js'

import { useAssetRecordRefresh } from './use-asset-record-refresh.js'
import { useCollectionFieldRefresh } from './use-collection-field-refresh.js'
import { useDocumentFieldRefresh } from './use-document-field-refresh.js'
import { useSymbolStackSync } from './use-symbol-stack-sync.js'
import { type DocumentTarget } from './workspace-path.js'

interface Props {
  ydoc: Y.Doc | null
  target: DocumentTarget | null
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

function usePageResolve(
  target: DocumentTarget | null,
  { resolve, resolveWith }: WorkspaceConfigValue,
) {
  const pinned = target?.kind === 'document' ? target.variantId : null
  return useMemo(
    () =>
      // oxlint-disable-next-line react-doctor/no-prop-callback-in-render -- a pure factory, memoized per pinned variant
      resolveWith?.({ context: pinned ? { variants: [pinned] } : undefined }) ??
      resolve,
    [resolve, resolveWith, pinned],
  )
}

function usePageDocument(
  ydoc: Y.Doc | null,
  target: DocumentTarget | null,
  config: WorkspaceConfigValue,
) {
  const documentId = target?.documentId ?? null
  const resolve = usePageResolve(target, config)
  const doc = useMemo(
    () =>
      ydoc && documentId
        ? createPageDocument({
            ydoc,
            registry: config.schemaRegistry,
            documentId,
            documentTypeRegistry: config.documentTypeRegistry,
          })
        : null,
    [ydoc, config.schemaRegistry, documentId, config.documentTypeRegistry],
  )

  const externalDataStore = useMemo(
    () =>
      doc && resolve
        ? createExternalDataStore({ doc, resolve, previews: config.previews })
        : undefined,
    [doc, resolve, config.previews],
  )

  return { doc, externalDataStore }
}

interface DocumentSessionProps {
  doc: PageDocument<SchemaRegistry>
  target: DocumentTarget
  externalDataStore?: ExternalDataStore<SchemaRegistry>
  collections: WorkspaceConfigValue['collections']
}

function DocumentSession({
  doc,
  target,
  externalDataStore,
  collections,
}: DocumentSessionProps) {
  const currentRoomSynced = useCurrentRoomSynced(doc.ydoc)
  const ready = useReferencesReady(currentRoomSynced ? doc : null)
  useDocumentLifecycle(ready, target.documentId, target.variantId)
  useAssetRecordRefresh(doc, externalDataStore)
  useCollectionFieldRefresh(externalDataStore, collections)
  useDocumentFieldRefresh(externalDataStore)
  return <DocumentTransitionEffects />
}

export function SyncedDocumentProviders({
  ydoc,
  target,
  config,
  children,
}: Props) {
  const { doc, externalDataStore } = usePageDocument(ydoc, target, config)
  const { symbolStack, setSymbolStack, fallbackToBase } =
    useSymbolStackSync(target)

  return (
    <DocumentNavigation
      doc={doc}
      registry={config.componentRegistry}
      externalDataStore={externalDataStore}
      symbolStack={symbolStack}
      onSymbolStackChange={setSymbolStack}
      onActivePathSymbolRemoved={fallbackToBase}
    >
      {doc && target && (
        <DocumentSession
          doc={doc}
          target={target}
          externalDataStore={externalDataStore}
          collections={config.collections}
        />
      )}
      {children}
      {doc && <CreateSymbolDialog />}
    </DocumentNavigation>
  )
}
