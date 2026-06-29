'use client'

import {
  type ReactNode,
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

import type {
  ComponentRegistry,
  ExternalDataStore,
  PageDocument,
  SchemaRegistry,
} from '#cms'

import { UndoManagerProvider } from './undo-context.js'

export interface DocumentStackEntry {
  doc: PageDocument<SchemaRegistry>
  symbolId?: string
}

export interface DocumentNavigationContextValue {
  stack: DocumentStackEntry[]
  currentDoc: PageDocument<SchemaRegistry>
  /** A requested symbol on the stack hasn't resolved (its subdoc is still loading). */
  loadingSymbol: boolean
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
  /** Controlled symbol stack (after the root). When provided, stack is computed from these symbol ids. */
  symbolStack?: string[]
  /** Called when the stack changes. Receives the new symbol-id list (after root). */
  onSymbolStackChange?: (symbolStack: string[]) => void
  /** Called when a symbol on the active path is removed live; defaults to collapsing to the base. */
  onActivePathSymbolRemoved?: () => void
  children: ReactNode
}

function resolveStack(
  rootDoc: PageDocument<SchemaRegistry>,
  symbolIds: string[],
): DocumentStackEntry[] {
  const entries: DocumentStackEntry[] = [{ doc: rootDoc }]
  for (const symbolId of symbolIds) {
    const symbolPageDoc = rootDoc.findSymbolPageDoc(symbolId)
    if (!symbolPageDoc) break
    entries.push({ doc: symbolPageDoc, symbolId })
  }
  return entries
}

export function DocumentNavigation({
  doc: rootDoc,
  registry,
  externalDataStore,
  symbolStack: controlledSymbolStack,
  onSymbolStackChange,
  onActivePathSymbolRemoved,
  children,
}: DocumentNavigationProps) {
  const [internalSymbolStack, setInternalSymbolStack] = useState<string[]>([])
  const symbolStack = controlledSymbolStack ?? internalSymbolStack

  const setSymbolStack = useCallback(
    (next: string[]) => {
      if (controlledSymbolStack === undefined) {
        setInternalSymbolStack(next)
      }
      onSymbolStackChange?.(next)
    },
    [controlledSymbolStack, onSymbolStackChange],
  )

  const [symbolReadyVersion, setSymbolReadyVersion] = useState(0)
  const stack = useMemo(() => {
    void symbolReadyVersion
    return resolveStack(rootDoc, symbolStack)
  }, [rootDoc, symbolStack, symbolReadyVersion])

  useEffect(() => {
    if (symbolStack.length === 0) return
    const stackSet = new Set(symbolStack)
    const readyListener = (symbolId: string) => {
      if (stackSet.has(symbolId)) {
        setSymbolReadyVersion((v) => v + 1)
      }
    }
    const removedListener = (symbolId: string) => {
      if (!stackSet.has(symbolId)) return
      if (onActivePathSymbolRemoved) onActivePathSymbolRemoved()
      else setSymbolStack([])
    }
    const subscribed = new Set<PageDocument<SchemaRegistry>>()
    function subscribe(doc: PageDocument<SchemaRegistry>) {
      if (subscribed.has(doc)) return
      subscribed.add(doc)
      doc.onSymbolDocReady(readyListener)
      doc.onSymbolRemoved(removedListener)
    }
    subscribe(rootDoc)
    for (const entry of stack) subscribe(entry.doc)
    return () => {
      for (const doc of subscribed) {
        doc.offSymbolDocReady(readyListener)
        doc.offSymbolRemoved(removedListener)
      }
    }
  }, [rootDoc, symbolStack, stack, setSymbolStack, onActivePathSymbolRemoved])
  const currentDoc = stack.at(-1)!.doc
  const loadingSymbol = stack.length - 1 < symbolStack.length

  const pushSymbol = useCallback(
    (symbolId: string) => setSymbolStack([...symbolStack, symbolId]),
    [setSymbolStack, symbolStack],
  )

  const pop = useCallback(() => {
    if (symbolStack.length === 0) return
    setSymbolStack(symbolStack.slice(0, -1))
  }, [setSymbolStack, symbolStack])

  const popTo = useCallback(
    (index: number) => {
      const nextLength = Math.max(0, index)
      if (nextLength >= symbolStack.length) return
      setSymbolStack(symbolStack.slice(0, nextLength))
    },
    [setSymbolStack, symbolStack],
  )

  const value = useMemo(
    (): DocumentNavigationContextValue => ({
      stack,
      currentDoc,
      loadingSymbol,
      registry,
      externalDataStore,
      pushSymbol,
      pop,
      popTo,
    }),
    [
      stack,
      currentDoc,
      loadingSymbol,
      registry,
      externalDataStore,
      pushSymbol,
      pop,
      popTo,
    ],
  )

  return (
    <DocumentNavigationContext value={value}>
      <UndoManagerProvider undoManager={currentDoc.undoManager}>
        {children}
      </UndoManagerProvider>
    </DocumentNavigationContext>
  )
}
