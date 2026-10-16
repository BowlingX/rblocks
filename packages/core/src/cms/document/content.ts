import type * as Y from 'yjs'

import { cloneYValue } from '#yjs'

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
