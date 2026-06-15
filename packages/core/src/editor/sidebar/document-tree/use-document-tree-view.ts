'use client'

import { useCallback, useMemo, useRef } from 'react'

import { type DocumentTreeNode, useDocumentTree } from '#cms/document-tree'

import { useWorkspaceTreeState } from './use-workspace-tree-state.js'

interface UseDocumentTreeViewArgs {
  rootId?: string
  onSelect?: (rowId: string | null) => void
}

/**
 * Wires the workspace `DocumentTree` GraphQL hook to the stable callbacks +
 * persistent expand state the `Tree` component expects.
 */
export function useDocumentTreeView({
  rootId,
  onSelect,
}: UseDocumentTreeViewArgs) {
  const tree = useDocumentTree(rootId)
  const treeRef = useRef(tree)
  treeRef.current = tree

  const { expandedIds, setExpandedIds } = useWorkspaceTreeState()
  const initialExpandedIdsRef = useRef<string[] | null>(null)
  if (initialExpandedIdsRef.current === null) {
    initialExpandedIdsRef.current = Array.from(expandedIds)
  }
  const defaultExpandedIds = useMemo(
    () => initialExpandedIdsRef.current ?? [],
    [],
  )

  const canDrag = useCallback(
    (node: DocumentTreeNode) => !treeRef.current.isPending(node.id),
    [],
  )

  const canDrop = useCallback(() => true, [])

  const handleDrop = useCallback(
    (...args: Parameters<typeof tree.handleDrop>) =>
      treeRef.current.handleDrop(...args),
    [],
  )

  const handleSelect = useCallback(
    (id: string | null) => {
      if (id === null) {
        onSelect?.(null)
        return
      }
      const node = treeRef.current.dataSource?.getNode(id)
      if (node?.nodeType === 'folder') return
      onSelect?.(id)
    },
    [onSelect],
  )

  const handleRename = useCallback((nodeId: string, newLabel: string) => {
    const trimmed = newLabel.trim()
    if (!trimmed) return
    void treeRef.current.setNodeName(nodeId, trimmed)
  }, [])

  const handleDelete = useCallback((nodeId: string) => {
    void treeRef.current.deleteNode(nodeId)
  }, [])

  return {
    tree,
    defaultExpandedIds,
    setExpandedIds,
    canDrag,
    canDrop,
    handleDrop,
    handleSelect,
    handleRename,
    handleDelete,
  }
}
