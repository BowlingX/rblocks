'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { DropPosition, TreeDropEvent } from '#ui/tree/tree-context.jsx'
import type { TreeDataSource, TreeNode } from '#ui/tree/tree-data-source.js'

import { type NestingPolicy } from './nesting-policy.js'
import {
  useWorkspaceTreeActiveId,
  useWorkspaceTreeState,
} from './use-workspace-tree-state.js'

export interface TreeController<TNode extends TreeNode> {
  dataSource: TreeDataSource<TNode> | null
  loading: boolean
  isPending: (nodeId: string) => boolean
  handleDrop: (event: TreeDropEvent) => void
  setNodeName: (nodeId: string, name: string) => unknown
  deleteNode: (nodeId: string) => Promise<void>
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
  handleDelete: (nodeId: string) => Promise<void>
}

const nodeTypeOf = (node: { nodeType: string }) => node.nodeType

function effectiveParentType<TNode extends TreeNode & { nodeType: string }>(
  dataSource: TreeDataSource<TNode> | null,
  targetNode: TNode,
  position: DropPosition,
  typeOf: (node: TNode) => string,
) {
  if (position === 'inside') return typeOf(targetNode)
  const parent = targetNode.parentId
    ? dataSource?.getNode(targetNode.parentId)
    : null
  return parent ? typeOf(parent) : 'root'
}

interface UseTreeBrowserViewArgs<
  TNode extends TreeNode & { nodeType: string },
> {
  tree: TreeController<TNode>
  stateKey: string
  onSelect?: (rowId: string | null) => void
  /** Rule deciding whether a dragged node may become a child of a parent. */
  canBeChildOf?: NestingPolicy
  /** The type `canBeChildOf` sees for a node; defaults to its `nodeType`. */
  nestingTypeOf?: (node: TNode) => string
  selectedId?: string | null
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
  nestingTypeOf = nodeTypeOf,
  selectedId,
}: UseTreeBrowserViewArgs<TNode>) {
  const treeRef = useRef(tree)
  useEffect(() => {
    treeRef.current = tree
  }, [tree])

  const { expandedIds, setExpandedIds } = useWorkspaceTreeState(stateKey)
  const [defaultExpandedIds] = useState(() => Array.from(expandedIds))
  const { setActiveId } = useWorkspaceTreeActiveId(stateKey)

  useEffect(() => {
    if (selectedId) setActiveId(selectedId)
  }, [selectedId, setActiveId])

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
        nestingTypeOf(draggedNode),
        effectiveParentType(dataSource, targetNode, position, nestingTypeOf),
      )
    },
    [canBeChildOf, nestingTypeOf],
  )

  const handleDrop = useCallback(
    (event: TreeDropEvent) => treeRef.current.handleDrop(event),
    [],
  )

  const handleSelect = useCallback(
    (id: string | null) => {
      setActiveId(id)
      if (id === null) {
        onSelect?.(null)
        return
      }
      const node = treeRef.current.dataSource?.getNode(id)
      if (node?.nodeType === 'folder') return
      onSelect?.(id)
    },
    [onSelect, setActiveId],
  )

  const handleRename = useCallback((nodeId: string, newLabel: string) => {
    const trimmed = newLabel.trim()
    if (!trimmed) return
    void treeRef.current.setNodeName(nodeId, trimmed)
  }, [])

  const handleDelete = useCallback(
    (nodeId: string) => treeRef.current.deleteNode(nodeId),
    [],
  )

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
