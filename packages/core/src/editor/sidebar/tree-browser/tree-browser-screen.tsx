'use client'

import { type ReactNode, useCallback } from 'react'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import { type ConfirmCopy, Dialog, useConfirmAction } from '#ui/dialog'

import { type NestingPolicy } from './nesting-policy.js'
import { TreeBrowserPanel } from './tree-browser-panel.js'
import { messages } from './tree-browser.lang.js'
import { TreeNodeActions } from './tree-node-actions.js'
import {
  type TreeController,
  useTreeBrowserView,
} from './use-tree-browser-view.js'
import { useTreeHistory } from './use-tree-history.js'
import { useTreeNodeLabel } from './use-tree-node-label.js'

const DELETE_COPY: ConfirmCopy = {
  title: messages.confirmDeleteTitle,
  description: messages.confirmDeleteDescription,
  action: messages.deleteNode,
  destructive: true,
}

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
  const { dataSource } = tree
  const deleteConfirm = useConfirmAction(
    DELETE_COPY,
    handleDelete,
    (nodeId) => {
      const node = dataSource?.getNode(nodeId)
      return { name: node ? nodeLabel(node) : undefined }
    },
  )
  const { request: requestDelete } = deleteConfirm

  const renderNodeActions = useCallback(
    (nodeId: string) => (
      <TreeNodeActions
        nodeId={nodeId}
        node={dataSource?.getNode(nodeId)}
        onDelete={requestDelete}
        onHistory={withHistory ? openHistory : undefined}
      />
    ),
    [dataSource, requestDelete, withHistory, openHistory],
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
      extraChildren={
        <>
          {withHistory ? dialog : null}
          <Dialog.Confirm {...deleteConfirm.dialog} />
        </>
      }
    />
  )
}
