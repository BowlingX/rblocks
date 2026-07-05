'use client'

import React, { type ReactNode, createContext, use, useMemo } from 'react'

import type { TreeDataSource, TreeNode } from './tree-data-source.js'
import type { TreeStoreApi } from './tree-store.js'
import type { FlatTreeNode } from './use-flat-tree.js'

export type DropPosition = 'before' | 'after' | 'inside'

/** DOM id for a tree row, used for `aria-activedescendant` wiring. */
export function getTreeOptionId(treeId: string, nodeId: string) {
  return `${treeId}-option-${nodeId}`
}

export type TreeDropEvent =
  | {
      kind: 'move'
      draggedId: string
      targetId: string
      position: DropPosition
    }
  | {
      kind: 'create'
      componentType: string
      targetId: string
      position: DropPosition
    }

export interface TreeContextValue<TNode extends TreeNode = TreeNode> {
  /** The data source providing tree data */
  dataSource: TreeDataSource<TNode>
  /** Zustand store API */
  store: TreeStoreApi
  /** Stable id prefix for this tree instance (used for item DOM ids) */
  treeId: string
  /** Flattened tree nodes */
  flatNodes: FlatTreeNode[]
  /** Get node by ID */
  getNodeById: (nodeId: string) => FlatTreeNode | undefined
  /** Get node index in flat list */
  getNodeIndex: (nodeId: string) => number
  /** Get ancestor IDs */
  getAncestorIds: (nodeId: string) => string[]
  /** Get node label for display */
  getNodeLabel: (nodeId: string) => string
  /** Get node icon */
  getNodeIcon?: (nodeId: string) => ReactNode
  /** Render action buttons for a node */
  renderNodeActions?: (nodeId: string) => ReactNode
  /** Render leading content for a node (e.g. a selection checkbox) */
  renderNodeLeading?: (nodeId: string) => ReactNode
  /** Whether drag and drop is enabled */
  enableDragDrop: boolean
  /** Whether tree is read-only */
  readOnly: boolean
  /** Callback when drop occurs */
  onDrop?: (event: TreeDropEvent) => void
  /** Callback when selection changes */
  onSelectChange?: (nodeId: string | null) => void
  /** Restrict which nodes can be selected; unselectable nodes toggle expansion instead */
  canSelect?: (nodeId: string) => boolean
  /** Callback when hover changes */
  onHoverChange?: (nodeId: string | null) => void
  /** Callback when an inline rename is committed */
  onRename?: (nodeId: string, newLabel: string) => void
  /** Resolve whether a given node id is allowed to enter inline-rename mode. */
  canRenameById?: (nodeId: string) => boolean
  /** Virtualizer scroll to index function */
  scrollToIndex: (index: number) => void
  /** Ref to the tree container for focus management */
  treeRef: React.RefObject<HTMLDivElement | null>
  /** Handler for native drag start */
  handleDragStart?: (
    event: React.DragEvent<HTMLDivElement>,
    nodeId: string,
  ) => void
}

const TreeContext = createContext<TreeContextValue | null>(null)

export function useTreeContext<TNode extends TreeNode = TreeNode>() {
  const ctx = use(TreeContext) as TreeContextValue<TNode> | null
  if (!ctx) {
    throw new Error('useTreeContext must be used within a Tree component')
  }
  return ctx
}

interface TreeProviderProps<
  TNode extends TreeNode,
> extends TreeContextValue<TNode> {
  children: ReactNode
}

export function TreeProvider<TNode extends TreeNode>({
  dataSource,
  store,
  treeId,
  flatNodes,
  getNodeById,
  getNodeIndex,
  getAncestorIds,
  getNodeLabel,
  getNodeIcon,
  renderNodeActions,
  renderNodeLeading,
  enableDragDrop,
  readOnly,
  onDrop,
  onSelectChange,
  canSelect,
  onHoverChange,
  onRename,
  canRenameById,
  scrollToIndex,
  treeRef,
  handleDragStart,
  children,
}: TreeProviderProps<TNode>) {
  const value = useMemo<TreeContextValue<TNode>>(
    () => ({
      dataSource,
      store,
      treeId,
      flatNodes,
      getNodeById,
      getNodeIndex,
      getAncestorIds,
      getNodeLabel,
      getNodeIcon,
      renderNodeActions,
      renderNodeLeading,
      enableDragDrop,
      readOnly,
      onDrop,
      onSelectChange,
      canSelect,
      onHoverChange,
      onRename,
      canRenameById,
      scrollToIndex,
      treeRef,
      handleDragStart,
    }),
    [
      dataSource,
      store,
      treeId,
      flatNodes,
      getNodeById,
      getNodeIndex,
      getAncestorIds,
      getNodeLabel,
      getNodeIcon,
      renderNodeActions,
      renderNodeLeading,
      enableDragDrop,
      readOnly,
      onDrop,
      onSelectChange,
      canSelect,
      onHoverChange,
      onRename,
      canRenameById,
      scrollToIndex,
      treeRef,
      handleDragStart,
    ],
  )

  return (
    <TreeContext.Provider value={value as unknown as TreeContextValue}>
      {children}
    </TreeContext.Provider>
  )
}
