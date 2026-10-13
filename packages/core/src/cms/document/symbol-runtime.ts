import * as Y from 'yjs'

import { referenceKey } from '#cms/static/serialize.js'

import type { PageDocument } from './create-page-document.js'
import type { SchemaRegistry } from './types.js'

type AnyPageDocument = PageDocument<SchemaRegistry>

export interface SymbolStore {
  symbols: Y.Map<Y.Doc>
  pageDocs: Map<string, AnyPageDocument>
  readyListeners: Set<(symbolId: string) => void>
  removedListeners: Set<(symbolId: string) => void>
  rootDoc?: AnyPageDocument
}

export function referencedInRoom(store: SymbolStore, key: string) {
  const docs = [store.rootDoc, ...store.pageDocs.values()]
  return docs.some(
    (candidate) => candidate && candidate.references.scan(key).length > 0,
  )
}

interface SymbolRuntimeDeps {
  ydoc: Y.Doc
  selfDocumentId: string
  store: SymbolStore
  ownsStore: boolean
  createPage: (symbolYdoc: Y.Doc) => AnyPageDocument
}

function ensureSymbols(
  { ydoc, selfDocumentId, store: { symbols } }: SymbolRuntimeDeps,
  ids: Iterable<string>,
) {
  const missing = [...ids].filter(
    (id) => id !== selfDocumentId && !symbols.has(id),
  )
  if (missing.length === 0) return
  const owner = symbols.doc ?? ydoc
  owner.transact(() => {
    for (const id of missing) symbols.set(id, new Y.Doc({ guid: id }))
  })
}

function watchReferences(deps: SymbolRuntimeDeps, page: AnyPageDocument) {
  const ensureReferenced = () =>
    ensureSymbols(deps, page.references.ids('symbol'))
  ensureReferenced()
  page.references.subscribe(ensureReferenced)
}

function whenStructured(symbolYdoc: Y.Doc, run: () => void) {
  if (symbolYdoc.getMap('structure').size > 0) {
    run()
    return
  }
  symbolYdoc.on('update', function onUpdate() {
    if (symbolYdoc.getMap('structure').size === 0) return
    symbolYdoc.off('update', onUpdate)
    run()
  })
}

export function createSymbolRuntime(deps: SymbolRuntimeDeps) {
  const { store } = deps
  const { symbols, pageDocs, readyListeners, removedListeners } = store

  function tryCreateSymbolPageDoc(symbolId: string) {
    if (pageDocs.has(symbolId)) return
    const symbolYdoc = symbols.get(symbolId)
    if (!symbolYdoc) return
    whenStructured(symbolYdoc, () => {
      if (pageDocs.has(symbolId)) return
      const page = deps.createPage(symbolYdoc)
      pageDocs.set(symbolId, page)
      watchReferences(deps, page)
      for (const listener of readyListeners) listener(symbolId)
    })
  }

  function dropSymbolPageDoc(symbolId: string) {
    pageDocs.delete(symbolId)
    for (const listener of removedListeners) listener(symbolId)
  }

  function attachRootDoc(doc: AnyPageDocument) {
    if (!deps.ownsStore) return
    store.rootDoc = doc
    watchReferences(deps, doc)
    for (const symbolId of symbols.keys()) {
      tryCreateSymbolPageDoc(symbolId)
    }
    symbols.observe((event) => {
      for (const [key, change] of event.changes.keys) {
        if (change.action !== 'add') dropSymbolPageDoc(key)
        if (change.action !== 'delete') {
          tryCreateSymbolPageDoc(key)
        } else if (referencedInRoom(store, referenceKey('symbol', key))) {
          ensureSymbols(deps, [key])
        }
      }
    })
  }

  return { attachRootDoc }
}
