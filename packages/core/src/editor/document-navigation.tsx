'use client'

import {
  type ReactNode,
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
} from 'react'

import type {
  ComponentRegistry,
  ExternalDataStore,
  PageDocument,
  SchemaRegistry,
} from '#cms'

interface DocumentStackEntry {
  doc: PageDocument<SchemaRegistry>
  symbolId?: string
}

interface DocumentNavigationContextValue {
  stack: DocumentStackEntry[]
  currentDoc: PageDocument<SchemaRegistry>
  registry: ComponentRegistry<SchemaRegistry>
  externalDataStore?: ExternalDataStore<SchemaRegistry>
  pushSymbol: (symbolId: string) => void
  pop: () => void
  popTo: (index: number) => void
}

const DocumentNavigationContext =
  createContext<DocumentNavigationContextValue | null>(null)

export function useDocumentNavigation() {
  return use(DocumentNavigationContext)
}

export interface DocumentNavigationProps {
  doc: PageDocument<SchemaRegistry>
  registry: ComponentRegistry<SchemaRegistry>
  externalDataStore?: ExternalDataStore<SchemaRegistry>
  children: ReactNode
}

export function DocumentNavigation({
  doc: rootDoc,
  registry,
  externalDataStore,
  children,
}: DocumentNavigationProps) {
  const [stack, setStack] = useState<DocumentStackEntry[]>([{ doc: rootDoc }])

  const currentDoc = useMemo(() => stack.at(-1)!.doc, [stack])

  const pushSymbol = useCallback((symbolId: string) => {
    setStack((prev) => {
      const baseDoc = prev[0]!.doc
      const symbolPageDoc = baseDoc.findSymbolPageDoc(symbolId)
      if (!symbolPageDoc) return prev
      return [...prev, { doc: symbolPageDoc, symbolId }]
    })
  }, [])

  const pop = useCallback(() => {
    setStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))
  }, [])

  const popTo = useCallback((index: number) => {
    setStack((prev) => {
      if (index < 0 || index >= prev.length) return prev
      return prev.slice(0, index + 1)
    })
  }, [])

  const value = useMemo(
    (): DocumentNavigationContextValue => ({
      stack,
      currentDoc,
      registry,
      externalDataStore,
      pushSymbol,
      pop,
      popTo,
    }),
    [stack, currentDoc, registry, externalDataStore, pushSymbol, pop, popTo],
  )

  return (
    <DocumentNavigationContext value={value}>
      {children}
    </DocumentNavigationContext>
  )
}
