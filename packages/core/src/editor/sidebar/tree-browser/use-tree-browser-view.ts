'use client'

import { useCallback, useEffect, useMemo, useRef } from 'react'

import type { DropPosition, TreeDropEvent } from '#/ui/tree/tree-context.jsx'
import type { TreeDataSource, TreeNode } from '#/ui/tree/tree-data-source.js'

import { type NestingPolicy } from './nesting-policy.js'
import { useWorkspaceTreeState } from './use-workspace-tree-state.js'

export interface TreeController<TNode extends TreeNode> {
  dataSource: TreeDataSource<TNode> | null
  loading: boolean
  isPending: (nodeId: string) => boolean
  handleDrop: (event: TreeDropEvent) => void
  setNodeName: (nodeId: string, name: string) => unknown
  deleteNode: (nodeId: string) => void
}

export interface TreeBrowserView<TNode extends TreeNode> {
  tree: TreeController<TNode>
  defaultExpandedIds: string[]
  setExpandedIds: (expandedIds: Set<string>) => void
  canDrag: (node: TNode) => boolean
  canDrop: (
    targetNode: TNode,
    position: DropPosition,
    draggedId: string | null,
  ) => boolean
  handleDrop: (event: TreeDropEvent) => void
  handleSelect: (id: string | null) => void
  handleRename: (nodeId: string, newLabel: string) => void
  handleDelete: (nodeId: string) => void
}

function effectiveParentType<TNode extends TreeNode & { nodeType: string }>(
  dataSource: TreeDataSource<TNode> | null,
  targetNode: TNode,
  position: DropPosition,
): string {
  if (position === 'inside') return targetNode.nodeType
  if (!targetNode.parentId) return 'root'
  return dataSource?.getNode(targetNode.parentId)?.nodeType ?? 'root'
}

interface UseTreeBrowserViewArgs<
  TNode extends TreeNode & { nodeType: string },
> {
  tree: TreeController<TNode>
  stateKey: string
  onSelect?: (rowId: string | null) => void
  /** Rule deciding whether a dragged node may become a child of a parent. */
  canBeChildOf?: NestingPolicy
}

/**
 * Wires a tree controller (`useDocumentTree`/`useSymbolTree`/`useTemplateTree`)
 * to the stable callbacks + persistent expand state the `Tree` component
 * expects. Folder rows are never reported as selected.
 */
export function useTreeBrowserView<
  TNode extends TreeNode & { nodeType: string },
>({
  tree,
  stateKey,
  onSelect,
  canBeChildOf,
}: UseTreeBrowserViewArgs<TNode>): TreeBrowserView<TNode> {
  const treeRef = useRef(tree)
  useEffect(() => {
    treeRef.current = tree
  }, [tree])

  const { expandedIds, setExpandedIds } = useWorkspaceTreeState(stateKey)
  const initialExpandedIdsRef = useRef<string[] | null>(null)
  if (initialExpandedIdsRef.current === null) {
    initialExpandedIdsRef.current = Array.from(expandedIds)
  }
  const defaultExpandedIds = useMemo(
    () => initialExpandedIdsRef.current ?? [],
    [],
  )

  const canDrag = useCallback(
    (node: TNode) => !treeRef.current.isPending(node.id),
    [],
  )

  const canDrop = useCallback(
    (targetNode: TNode, position: DropPosition, draggedId: string | null) => {
      if (!canBeChildOf || !draggedId) return true
      const dataSource = treeRef.current.dataSource
      const draggedNode = dataSource?.getNode(draggedId)
      if (!draggedNode) return false
      return canBeChildOf(
        draggedNode.nodeType,
        effectiveParentType(dataSource, targetNode, position),
      )
    },
    [canBeChildOf],
  )

  const handleDrop = useCallback(
    (event: TreeDropEvent) => treeRef.current.handleDrop(event),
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
