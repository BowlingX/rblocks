'use client'

import { useEffect } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { useBridge } from '#bridge'
import { useCanvas } from '#canvas'
import { nodeHitAt } from '#canvas/node-at-point.js'
import { listenForDoubleClicks } from '#richtext/edit-gestures.js'

/** Asks native to open the symbol under a mouse's double click, also in a read-only document. */
export function useSymbolOpening(doc: PageDocument<SchemaRegistry>) {
  const { runtime } = useBridge()
  const { rootRef, surface } = useCanvas()
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    return listenForDoubleClicks(root, (point) => {
      const symbolId = nodeHitAt(surface, doc, point)?.symbolRefId
      if (symbolId) runtime.emit('symbol.open', { symbolId })
    })
  }, [doc, rootRef, surface, runtime])
}
