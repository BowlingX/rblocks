'use client'

import { type ReactNode, useCallback } from 'react'

import type { TreeNode } from '#/ui/tree/tree-data-source.js'

import { type NestingPolicy } from './nesting-policy.js'
import { TreeBrowserPanel } from './tree-browser-panel.js'
import { TreeNodeActions } from './tree-node-actions.js'
import {
  type TreeController,
  useTreeBrowserView,
} from './use-tree-browser-view.js'
import { useTreeHistory } from './use-tree-history.js'
import { useTreeNodeLabel } from './use-tree-node-label.js'

interface TreeBrowserScreenProps<
  TNode extends TreeNode & {
    nodeType: string
    documentId: string | null
    name: string
    slug: string | null
  },
> {
  tree: TreeController<TNode>
  stateKey: string
  canBeChildOf: NestingPolicy
  getNodeIcon: (node: TNode) => ReactNode
  dragMoveType: string
  acceptDrag: (types: readonly string[]) => boolean
  getNodeDragData?: (node: TNode) => Record<string, string>
  onDragStartNode?: (nodeId: string) => void
  onDragEnd?: () => void
  emptyMessage: ReactNode
  /** Show a per-node "History…" action (documents + symbols; never templates). */
  withHistory?: boolean
  selectedId?: string | null
  onSelect?: (rowId: string | null) => void
}

export function TreeBrowserScreen<
  TNode extends TreeNode & {
    nodeType: string
    documentId: string | null
    name: string
    slug: string | null
  },
>({
  tree,
  stateKey,
  canBeChildOf,
  getNodeIcon,
  dragMoveType,
  acceptDrag,
  getNodeDragData,
  onDragStartNode,
  onDragEnd,
  emptyMessage,
  withHistory,
  selectedId,
  onSelect,
}: TreeBrowserScreenProps<TNode>) {
  const view = useTreeBrowserView({ tree, stateKey, onSelect, canBeChildOf })
  const { handleDelete } = view

  const { openHistory, dialog } = useTreeHistory(tree.dataSource)
  const nodeLabel = useTreeNodeLabel()

  const renderNodeActions = useCallback(
    (nodeId: string) => {
      const node = tree.dataSource?.getNode(nodeId)
      return (
        <TreeNodeActions
          nodeId={nodeId}
          node={node}
          onDelete={handleDelete}
          onHistory={withHistory ? openHistory : undefined}
        />
      )
    },
    [tree.dataSource, handleDelete, withHistory, openHistory],
  )

  return (
    <TreeBrowserPanel
      view={view}
      selectedId={selectedId}
      getNodeLabel={nodeLabel}
      getNodeIcon={getNodeIcon}
      dragMoveType={dragMoveType}
      acceptDrag={acceptDrag}
      getNodeDragData={getNodeDragData}
      onDragStartNode={onDragStartNode}
      onDragEnd={onDragEnd}
      renderNodeActions={renderNodeActions}
      emptyMessage={emptyMessage}
      extraChildren={withHistory ? dialog : undefined}
    />
  )
}
