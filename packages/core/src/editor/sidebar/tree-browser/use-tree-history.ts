'use client'

import {
  createElement,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import type { TreeDataSource, TreeNode } from '#/ui/tree/tree-data-source.js'

import { HistoryDialog } from '#editor/history'

interface HistoryNode {
  documentId: string | null
}

/**
 * Per-node "History…" wiring shared by the document and symbol panels: opens a
 * `HistoryDialog` for a node's backing document. Returns the trigger and the
 * dialog element to render as a panel sibling.
 */
export function useTreeHistory<TNode extends TreeNode & HistoryNode>(
  dataSource: TreeDataSource<TNode> | null,
): { openHistory: (nodeId: string) => void; dialog: ReactNode } {
  const dataSourceRef = useRef(dataSource)
  useEffect(() => {
    dataSourceRef.current = dataSource
  }, [dataSource])

  const [documentId, setDocumentId] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  const openHistory = useCallback((nodeId: string) => {
    const node = dataSourceRef.current?.getNode(nodeId)
    if (!node?.documentId) return
    setDocumentId(node.documentId)
    setOpen(true)
  }, [])

  const onOpenChange = useCallback((next: boolean) => setOpen(next), [])

  const dialog = createElement(HistoryDialog, {
    documentId,
    open,
    onOpenChange,
  })

  return { openHistory, dialog }
}
