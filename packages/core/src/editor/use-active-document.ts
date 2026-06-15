'use client'

import { useDocumentNavigation } from './document-navigation.js'
import { useDocumentSyncStore } from './document-sync-store.js'

export function useActiveDocument() {
  const nav = useDocumentNavigation()
  const lifecycle = useDocumentSyncStore((s) => s.lifecycle)
  const rootLoading = lifecycle === 'loading' || lifecycle === 'switching'
  return {
    doc: nav?.currentDoc ?? null,
    loading: rootLoading || (nav?.loadingSymbol ?? false),
  }
}
