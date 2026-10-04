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

export function createSymbolRuntime(deps: {
  ydoc: Y.Doc
  selfDocumentId: string
  store: SymbolStore
  ownsStore: boolean
  createPage: (symbolYdoc: Y.Doc) => AnyPageDocument
}) {
  const { ydoc, selfDocumentId, store, ownsStore } = deps
  const { symbols, pageDocs, readyListeners, removedListeners } = store

  function notifySymbolDocReady(symbolId: string) {
    for (const listener of readyListeners) {
      listener(symbolId)
    }
  }

  function notifySymbolRemoved(symbolId: string) {
    for (const listener of removedListeners) {
      listener(symbolId)
    }
  }

  function ensureSymbols(ids: Iterable<string>) {
    const missing = [...ids].filter(
      (id) => id !== selfDocumentId && !symbols.has(id),
    )
    if (missing.length === 0) return
    const owner = symbols.doc ?? ydoc
    owner.transact(() => {
      for (const id of missing) symbols.set(id, new Y.Doc({ guid: id }))
    })
  }

  function ensureReferenced(page: AnyPageDocument) {
    ensureSymbols(page.references.ids('symbol'))
  }

  function watchReferences(page: AnyPageDocument) {
    ensureReferenced(page)
    page.references.subscribe(() => ensureReferenced(page))
  }

  function tryCreateSymbolPageDoc(symbolId: string) {
    if (pageDocs.has(symbolId)) return
    const symbolYdoc = symbols.get(symbolId)
    if (!symbolYdoc) return
    const create = () => {
      if (pageDocs.has(symbolId)) return
      const page = deps.createPage(symbolYdoc)
      pageDocs.set(symbolId, page)
      watchReferences(page)
      notifySymbolDocReady(symbolId)
    }
    if (symbolYdoc.getMap('structure').size === 0) {
      symbolYdoc.on('update', function onUpdate() {
        if (symbolYdoc.getMap('structure').size > 0) {
          symbolYdoc.off('update', onUpdate)
          create()
        }
      })
      return
    }
    create()
  }

  function dropSymbolPageDoc(symbolId: string) {
    pageDocs.delete(symbolId)
    notifySymbolRemoved(symbolId)
  }

  function attachRootDoc(doc: AnyPageDocument) {
    if (!ownsStore) return
    store.rootDoc = doc
    watchReferences(doc)
    for (const symbolId of symbols.keys()) {
      tryCreateSymbolPageDoc(symbolId)
    }
    symbols.observe((event) => {
      for (const [key, change] of event.changes.keys) {
        if (change.action !== 'add') dropSymbolPageDoc(key)
        if (change.action !== 'delete') {
          tryCreateSymbolPageDoc(key)
        } else if (referencedInRoom(store, referenceKey('symbol', key))) {
          ensureSymbols([key])
        }
      }
    })
  }

  return { attachRootDoc }
}
