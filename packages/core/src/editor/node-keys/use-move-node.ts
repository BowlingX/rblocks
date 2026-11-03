'use client'

import { useCallback } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import { moveNodeByCommand } from '#cms/document.js'

import { useSelectNodeAfterUpdate } from './use-node-selection.js'

/** Swaps `nodeId` with its previous (`-1`) or next (`1`) sibling as one undo step and keeps it selected. */
export function useMoveNode(doc: PageDocument<SchemaRegistry>) {
  const select = useSelectNodeAfterUpdate()
  return useCallback(
    (nodeId: string, offset: -1 | 1) => {
      if (moveNodeByCommand(doc, nodeId, offset)) select(nodeId)
    },
    [doc, select],
  )
}
