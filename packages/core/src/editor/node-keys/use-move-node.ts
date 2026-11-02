'use client'

import { useCallback } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import { moveNodeCommand } from './node-commands.js'
import { siblingOf } from './node-relations.js'
import { useSelectNodeAfterUpdate } from './use-node-selection.js'

/** Swaps `nodeId` with its previous (`-1`) or next (`1`) sibling as one undo step and keeps it selected. */
export function useMoveNode(doc: PageDocument<SchemaRegistry>) {
  const select = useSelectNodeAfterUpdate()
  return useCallback(
    (nodeId: string, offset: -1 | 1) => {
      const sibling = siblingOf(doc, nodeId, offset)
      if (!sibling) return
      const position = offset < 0 ? 'before' : 'after'
      select(moveNodeCommand(doc, nodeId, sibling, position))
    },
    [doc, select],
  )
}
