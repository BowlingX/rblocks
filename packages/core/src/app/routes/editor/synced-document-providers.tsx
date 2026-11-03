'use client'

import { type ReactNode, useEffect, useRef } from 'react'

import { useOpenDocument } from '#app/document-session'
import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { SymbolTrashContext, useIsSymbolTrashed } from '#cms/symbol-tree'
import { DocumentNavigation, DocumentTransitionEffects } from '#editor'
import { useDocumentSyncStore } from '#editor/document-sync-store.js'
import { CreateSymbolDialog } from '#editor/node-actions'

import { useSymbolStackSync } from './use-symbol-stack-sync.js'
import { type DocumentTarget } from './workspace-path.js'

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

function DocumentLifecycle({
  ready,
  target,
}: {
  ready: boolean
  target: DocumentTarget
}) {
  useDocumentLifecycle(ready, target.documentId, target.variantId)
  return <DocumentTransitionEffects />
}

/** Editor state over the open document: symbol navigation in the URL, the sync lifecycle and the symbol dialog. */
export function SyncedDocumentProviders({ children }: { children: ReactNode }) {
  const { target, doc, externalDataStore, ready } = useOpenDocument()
  const { componentRegistry } = useWorkspaceConfig()
  const isSymbolTrashed = useIsSymbolTrashed()
  const { symbolStack, setSymbolStack } = useSymbolStackSync(
    target,
    isSymbolTrashed,
  )

  return (
    <DocumentNavigation
      doc={doc}
      registry={componentRegistry}
      externalDataStore={externalDataStore}
      symbolStack={symbolStack}
      onSymbolStackChange={setSymbolStack}
    >
      {doc && target && <DocumentLifecycle ready={ready} target={target} />}
      <SymbolTrashContext value={isSymbolTrashed}>
        {children}
      </SymbolTrashContext>
      {doc && <CreateSymbolDialog />}
    </DocumentNavigation>
  )
}
