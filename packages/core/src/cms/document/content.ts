import type * as Y from 'yjs'

import { cloneYValue } from '#yjs'

import { createPageDocument } from './create-page-document.js'

const PAGE_CONTENT_KEYS = ['structure', 'values', 'meta'] as const

export function replacePageDocContent(target: Y.Doc, source: Y.Doc) {
  target.transact(() => {
    for (const key of PAGE_CONTENT_KEYS) {
      const targetMap = target.getMap<unknown>(key)
      const sourceMap = source.getMap<unknown>(key)
      targetMap.clear()
      for (const [nodeKey, value] of sourceMap.entries()) {
        targetMap.set(nodeKey, cloneYValue(value))
      }
    }
  })
}

export function restorePageContent(
  target: Y.Doc,
  source: Y.Doc,
  deletedSymbolIds: Iterable<string>,
) {
  replacePageDocContent(target, source)
  const page = createPageDocument({ ydoc: target, registry: {} })
  let stripped = false
  for (const symbolId of deletedSymbolIds) {
    page.removeSymbolRefs(symbolId)
    stripped = true
  }
  if (!stripped) page.reconcileSymbolsMap()
}
