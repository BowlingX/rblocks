import * as Y from 'yjs'

import { referenceKey } from '#cms/static/serialize.js'

import type { PageDocument } from './create-page-document.js'
import type { SchemaRegistry } from './types.js'

type AnyPageDocument = PageDocument<SchemaRegistry>

export interface SymbolStore {
  symbols: Y.Map<Y.Doc>
  pageDocs: Map<string, AnyPageDocument>
  readyListeners: Set<(symbolId: string) => void>
  /** Symbols to load without a reference to them. */
  requested: Set<string>
  rootDoc?: AnyPageDocument
}

interface SymbolRuntimeDeps {
  ydoc: Y.Doc
  selfDocumentId: string
  store: SymbolStore
  ownsStore: boolean
  createPage: (symbolYdoc: Y.Doc) => AnyPageDocument
}

/** Adds the symbols missing from the store and asks to load the others, as a stored symbol loads only on request. */
function ensureSymbols(
  { ydoc, selfDocumentId, store: { symbols } }: SymbolRuntimeDeps,
  ids: Iterable<string>,
) {
  const unloaded = [...ids].filter(
    (id) => id !== selfDocumentId && !symbols.get(id)?.shouldLoad,
  )
  if (unloaded.length === 0) return
  const owner = symbols.doc ?? ydoc
  owner.transact(() => {
    for (const id of unloaded) {
      const stored = symbols.get(id)
      if (stored) stored.load()
      else symbols.set(id, new Y.Doc({ guid: id }))
    }
  })
}

function watchReferences(deps: SymbolRuntimeDeps, page: AnyPageDocument) {
  const ensureReferenced = () =>
    ensureSymbols(deps, page.references.ids('symbol'))
  ensureReferenced()
  return page.references.subscribe(ensureReferenced)
}

function whenStructured(symbolYdoc: Y.Doc, open: () => () => void) {
  const structure = symbolYdoc.getMap('structure')
  if (structure.size > 0) return open()
  let cleanup: () => void
  const onUpdate = () => {
    if (structure.size === 0) return
    symbolYdoc.off('update', onUpdate)
    cleanup = open()
  }
  cleanup = () => symbolYdoc.off('update', onUpdate)
  symbolYdoc.on('update', onUpdate)
  return () => cleanup()
}

export function createSymbolRuntime(deps: SymbolRuntimeDeps) {
  const { store } = deps
  const { symbols, pageDocs, readyListeners } = store
  const cleanups = new Map<string, () => void>()
  let unwatchRoot: (() => void) | undefined

  function notifyReady(symbolId: string) {
    for (const listener of readyListeners) listener(symbolId)
  }

  function isWanted(symbolId: string) {
    if (store.requested.has(symbolId)) return true
    const key = referenceKey('symbol', symbolId)
    return [store.rootDoc, ...pageDocs.values()].some((page) =>
      page?.references.has(key),
    )
  }

  function dropSymbolPage(symbolId: string) {
    cleanups.get(symbolId)?.()
    cleanups.delete(symbolId)
    const page = pageDocs.get(symbolId)
    if (!page) return false
    page.destroy()
    pageDocs.delete(symbolId)
    return true
  }

  function openSymbolPage(symbolId: string, symbolYdoc: Y.Doc) {
    const page = deps.createPage(symbolYdoc)
    pageDocs.set(symbolId, page)
    const unwatch = watchReferences(deps, page)
    notifyReady(symbolId)
    return unwatch
  }

  function tryCreateSymbolPageDoc(symbolId: string) {
    if (pageDocs.has(symbolId) || cleanups.has(symbolId)) return
    const symbolYdoc = symbols.get(symbolId)
    if (!symbolYdoc) return
    cleanups.set(
      symbolId,
      whenStructured(symbolYdoc, () => openSymbolPage(symbolId, symbolYdoc)),
    )
  }

  const onSymbolsChange = (event: Y.YMapEvent<Y.Doc>) => {
    for (const [key, change] of event.changes.keys) {
      if (change.action !== 'add' && dropSymbolPage(key)) notifyReady(key)
      if (isWanted(key)) symbols.get(key)?.load()
      tryCreateSymbolPageDoc(key)
    }
  }

  function attachRootDoc(doc: AnyPageDocument) {
    if (!deps.ownsStore) return
    store.rootDoc = doc
    unwatchRoot = watchReferences(deps, doc)
    for (const symbolId of symbols.keys()) {
      tryCreateSymbolPageDoc(symbolId)
    }
    symbols.observe(onSymbolsChange)
  }

  function destroy() {
    if (!deps.ownsStore) return
    symbols.unobserve(onSymbolsChange)
    unwatchRoot?.()
    for (const symbolId of cleanups.keys()) dropSymbolPage(symbolId)
    readyListeners.clear()
    store.rootDoc = undefined
  }

  return { attachRootDoc, destroy }
}
