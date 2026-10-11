'use client'

import { useCallback } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import { siblingOf } from './node-relations.js'
import { useSelectNodeAfterUpdate } from './use-node-selection.js'

/** Swaps `nodeId` with its previous (`-1`) or next (`1`) sibling as one undo step and keeps it selected. */
export function useMoveNode(doc: PageDocument<SchemaRegistry>) {
  const select = useSelectNodeAfterUpdate()
  return useCallback(
    (nodeId: string, offset: -1 | 1) => {
      const sibling = siblingOf(doc, nodeId, offset)
      if (!sibling) return
      doc.undoManager.stopCapturing()
      doc.moveNodeRelativeTo(nodeId, sibling, offset < 0 ? 'before' : 'after')
      select(nodeId)
    },
    [doc, select],
  )
}
