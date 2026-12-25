'use client'

import React, { type ReactNode, createContext, use } from 'react'

import type { TreeDataSource, TreeNode } from './tree-data-source.js'
import type { TreeStoreApi } from './tree-store.js'
import type { FlatTreeNode } from './use-flat-tree.js'

export type DropPosition = 'before' | 'after' | 'inside'

/** What a row's icon and label are coloured as. */
export type TreeNodeTone = 'symbol'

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
  /** Get the description line under a node's label */
  getNodeDescription?: (nodeId: string) => ReactNode
  /** Height of every row in pixels */
  itemHeight: number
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
  /** Disabled nodes render muted */
  isNodeDisabled?: (nodeId: string) => boolean
  /** Colours a node's icon and label */
  getNodeTone?: (nodeId: string) => TreeNodeTone | undefined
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

export function TreeProvider<TNode extends TreeNode>({
  value,
  children,
}: {
  value: TreeContextValue<TNode>
  children: ReactNode
}) {
  return (
    <TreeContext value={value as unknown as TreeContextValue}>
      {children}
    </TreeContext>
  )
}
