import * as Y from 'yjs'

import type { PageDocument } from './create-page-document.js'
import type { NodeValues } from './node-map.js'
import type { SchemaRegistry } from './types.js'

type AnyPageDocument = PageDocument<SchemaRegistry>

export interface SymbolStore {
  symbols: Y.Map<Y.Doc>
  pageDocs: Map<string, AnyPageDocument>
  readyListeners: Set<(symbolId: string) => void>
  removedListeners: Set<(symbolId: string) => void>
  rootDoc?: AnyPageDocument
}

export function createSymbolRuntime(deps: {
  ydoc: Y.Doc
  selfDocumentId: string
  values: NodeValues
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

  function registerReferencedSymbols(page: AnyPageDocument) {
    const owner = symbols.doc ?? ydoc
    owner.transact(() => {
      for (const sid of page.getReferencedSymbolIds()) {
        if (sid === selfDocumentId) continue
        if (!symbols.has(sid)) symbols.set(sid, new Y.Doc({ guid: sid }))
      }
    })
  }

  function symbolReferencedInRoom(symbolId: string) {
    const docs = [store.rootDoc, ...pageDocs.values()]
    for (const candidate of docs) {
      if (candidate?.getReferencedSymbolIds().includes(symbolId)) return true
    }
    return false
  }

  function tryCreateSymbolPageDoc(symbolId: string) {
    if (pageDocs.has(symbolId)) return
    const symbolYdoc = symbols.get(symbolId)
    if (!symbolYdoc) return
    const create = () => {
      if (pageDocs.has(symbolId)) return
      const page = deps.createPage(symbolYdoc)
      pageDocs.set(symbolId, page)
      registerReferencedSymbols(page)
      symbolYdoc.getMap('values').observe(() => registerReferencedSymbols(page))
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

  function attachRootDoc(doc: AnyPageDocument) {
    if (!ownsStore) return
    store.rootDoc = doc
    registerReferencedSymbols(doc)
    for (const symbolId of symbols.keys()) {
      tryCreateSymbolPageDoc(symbolId)
    }
    symbols.observe((event) => {
      for (const [key, change] of event.changes.keys) {
        if (change.action === 'add') {
          tryCreateSymbolPageDoc(key)
        } else if (change.action === 'delete') {
          pageDocs.delete(key)
          notifySymbolRemoved(key)
        }
      }
    })
    deps.values.observe(() => registerReferencedSymbols(doc))
  }

  return {
    registerReferencedSymbols,
    symbolReferencedInRoom,
    tryCreateSymbolPageDoc,
    attachRootDoc,
  }
}
