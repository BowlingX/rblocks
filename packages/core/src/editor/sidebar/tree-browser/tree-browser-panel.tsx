'use client'

import { type ReactNode } from 'react'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import { emptyState } from '#ui/shared/empty-state.js'
import { Tree } from '#ui/tree'

import styles from './styles.module.css'
import { type TreeBrowserView } from './use-tree-browser-view.js'

/** How a tree renders and drags its rows; passed through unchanged by `TreeBrowserScreen`. */
export interface TreeBrowserDisplayProps<TNode extends TreeNode> {
  getNodeIcon: (node: TNode) => ReactNode
  dragMoveType: string
  acceptDrag: (types: readonly string[]) => boolean
  getNodeDragData?: (node: TNode) => Record<string, string>
  onDragStartNode?: (nodeId: string) => void
  onDragEnd?: () => void
  emptyMessage: ReactNode
}

interface TreeBrowserPanelProps<
  TNode extends TreeNode,
> extends TreeBrowserDisplayProps<TNode> {
  view: TreeBrowserView<TNode>
  selectedId?: string | null
  getNodeLabel: (node: TNode) => string
  renderNodeActions?: (nodeId: string) => ReactNode
  extraChildren?: ReactNode
}

export function TreeBrowserPanel<TNode extends TreeNode>({
  view,
  selectedId,
  getNodeLabel,
  getNodeIcon,
  dragMoveType,
  acceptDrag,
  getNodeDragData,
  onDragStartNode,
  onDragEnd,
  renderNodeActions,
  emptyMessage,
  extraChildren,
}: TreeBrowserPanelProps<TNode>) {
  if (!view.tree.dataSource) {
    return view.tree.loading ? (
      <TreeBrowserSkeleton />
    ) : (
      <div className={emptyState()}>{emptyMessage}</div>
    )
  }

  return (
    <div className={styles['root']}>
      <div className={styles['body']}>
        <Tree
          dataSource={view.tree.dataSource}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          selectedId={selectedId ?? null}
          onSelectChange={view.handleSelect}
          onRename={view.handleRename}
          defaultExpandedIds={view.defaultExpandedIds}
          onExpandedChange={view.setExpandedIds}
          renderNodeActions={renderNodeActions}
          showSearch
          enableDragDrop
          canDrag={view.canDrag}
          canDrop={view.canDrop}
          dragMoveType={dragMoveType}
          acceptDrag={acceptDrag}
          getNodeDragData={getNodeDragData}
          onDragStartNode={onDragStartNode}
          onDragEnd={onDragEnd}
          onDrop={view.handleDrop}
        />
      </div>
      {extraChildren}
    </div>
  )
}

function TreeBrowserSkeleton() {
  return (
    <div className={styles['skeleton']} aria-busy="true" aria-live="polite">
      <div className={styles['skeletonRow']} />
      <div className={styles['skeletonRow']} />
      <div className={styles['skeletonRow']} />
    </div>
  )
}
