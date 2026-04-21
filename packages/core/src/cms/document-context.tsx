'use client'

import { createContext, use } from 'react'

import type { HocuspocusProvider } from '@hocuspocus/provider'
import type * as Y from 'yjs'

interface DocumentContextValue {
  document: Y.Doc | null
  provider: HocuspocusProvider | null
  synced: boolean
}

export const DocumentContext = createContext<DocumentContextValue | null>(null)

export const useDocument = () => {
  const ctx = use(DocumentContext)

  if (!ctx?.document) throw new Error('No document context')

  return ctx
}

export const useDocumentProvider = () => {
  const ctx = use(DocumentContext)
  return ctx?.provider ?? null
}
