'use client'

import { type ReactNode, memo, useId, useMemo, useRef } from 'react'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { SharedTooltip } from '#ui/tooltip'

import type { TreeDataSource, TreeNode } from './tree-data-source.js'
import type { FlatTreeNode } from './use-flat-tree.js'
import type { useTreeVirtualizer } from './use-tree-virtualizer.js'

import styles from './styles.module.css'
import { type TreeContextValue, TreeProvider } from './tree-context.js'
import { TreeDropIndicator } from './tree-drop-indicator.js'
import { TreeItem } from './tree-item.js'
import { getTreeOptionId } from './tree-option-id.js'
import { TreeSearch } from './tree-search.js'
import { messages } from './tree.lang.js'
import {
  type DropIndicatorState,
  type TreeDndProps,
  useTreeDnd,
} from './use-tree-dnd.js'
import { useTreeKeyboard } from './use-tree-keyboard.js'
import {
  useSyncedTreeState,
  useTreeSelectionHandlers,
  useTreeView,
} from './use-tree-model.js'

interface TreeListProps {
  nodes: FlatTreeNode[]
  virtualizer: ReturnType<typeof useTreeVirtualizer>['virtualizer']
  dropIndicator: DropIndicatorState | null
}

function TreeList({ nodes, virtualizer, dropIndicator }: TreeListProps) {
  const totalSize = virtualizer.getTotalSize()
  const style = useMemo(() => ({ height: totalSize }), [totalSize])
  return (
    <div className={styles['listContainer']} style={style}>
      {virtualizer.getVirtualItems().map((virtualItem) => {
        const node = nodes[virtualItem.index]
        if (!node) return null
        return (
          <TreeItem key={node.id} node={node} offsetY={virtualItem.start} />
        )
      })}
      {dropIndicator && <TreeDropIndicator indicator={dropIndicator} />}
    </div>
  )
}

function TreeEmptyState({ filtering }: { filtering: boolean }) {
  const intl = useIntl()
  return (
    <div className={styles['emptyState']}>
      {intl.formatMessage(
        filtering ? messages.noMatchingItems : messages.noItems,
      )}
    </div>
  )
}

export type NodePosition = 'before' | 'after' | 'inside'

export interface TreeProps<
  TNode extends TreeNode = TreeNode,
> extends TreeDndProps<TNode> {
  /** The data source providing tree data */
  dataSource: TreeDataSource<TNode>
  /** Root node ID (defaults to 'root') */
  rootId?: string
  /** Function to get display label for a node */
  getNodeLabel: (node: TNode) => string
  /** Function to get icon for a node */
  getNodeIcon?: (node: TNode) => ReactNode
  /** A second, muted line under a node's label, e.g. its publish status; rows grow to fit it */
  getNodeDescription?: (node: TNode) => ReactNode
  /** Controlled selected node ID */
  selectedId?: string | null
  /** Callback when selection changes */
  onSelectChange?: (nodeId: string | null) => void
  /**
   * Restrict which nodes can be selected. Clicking or activating an
   * unselectable node toggles its expansion instead of moving the selection.
   */
  canSelect?: (nodeId: string) => boolean
  /** Disabled nodes render muted and cannot be selected; they still expand. */
  isNodeDisabled?: (nodeId: string) => boolean
  /**
   * Custom action for Enter/Space (or Enter from the search box) on the focused
   * node. Overrides the default select behaviour — e.g. checkable trees pass a
   * toggle so the keyboard ticks the row's checkbox instead of selecting it.
   */
  onNodeActivate?: (nodeId: string) => void
  /** Controlled hovered node ID */
  hoveredId?: string | null
  /** Callback when hover changes */
  onHoverChange?: (nodeId: string | null) => void
  /** Controlled expanded node IDs */
  expandedIds?: Set<string>
  /** Callback when expanded state changes */
  onExpandedChange?: (expandedIds: Set<string>) => void
  /** Show search input */
  showSearch?: boolean
  /** Enable drag and drop reordering */
  enableDragDrop?: boolean
  /** Read-only mode: no drag and drop, no rename. Selection still works. */
  readOnly?: boolean
  /** Render action buttons for a node (shown on hover/selection) */
  renderNodeActions?: (nodeId: string) => ReactNode
  /** Render leading content for a node (e.g. a selection checkbox), always visible before the icon */
  renderNodeLeading?: (nodeId: string) => ReactNode
  /** Additional class name */
  className?: string
  /** Default expanded node IDs (uncontrolled) */
  defaultExpandedIds?: string[]
  /** Controlled inline-rename target. Pass `null` to clear. */
  editingId?: string | null
  /** Callback when the editing target changes (start/stop). */
  onEditingIdChange?: (nodeId: string | null) => void
  /** Callback when an inline rename is committed (new label differs). */
  onRename?: (nodeId: string, newLabel: string) => void
  /** Check if a node can be inline-renamed (defaults to true when `onRename` is set). */
  canRename?: (node: TNode) => boolean
  /** Custom empty-state element shown when there are no nodes. Defaults to a "No items" placeholder. */
  emptyState?: ReactNode
}

/** `canSelect` and `onNodeActivate` with disabled nodes left out. */
function useEnabledNodes({
  canSelect,
  onNodeActivate,
  isNodeDisabled,
}: Pick<TreeProps, 'canSelect' | 'onNodeActivate' | 'isNodeDisabled'>) {
  return useMemo(() => {
    if (!isNodeDisabled) return { canSelect, onNodeActivate }
    return {
      canSelect: (nodeId: string) =>
        !isNodeDisabled(nodeId) && (canSelect?.(nodeId) ?? true),
      onNodeActivate:
        onNodeActivate &&
        ((nodeId: string) => {
          if (!isNodeDisabled(nodeId)) onNodeActivate(nodeId)
        }),
    }
  }, [canSelect, onNodeActivate, isNodeDisabled])
}

function TreeImpl<TNode extends TreeNode = TreeNode>(props: TreeProps<TNode>) {
  const {
    dataSource,
    showSearch = false,
    enableDragDrop = false,
    readOnly = false,
    className,
    emptyState,
  } = props
  const intl = useIntl()
  const treeRef = useRef<HTMLDivElement>(null)
  const treeId = useId()

  const { canSelect, onNodeActivate } = useEnabledNodes(props)
  const state = useSyncedTreeState(props)
  const { store, focusedId, editingId, draggedId } = state
  const view = useTreeView(props, state, treeRef)
  const { nodes, getNodeIndex } = view
  const selection = useTreeSelectionHandlers(props, state, view)

  const { handleKeyDown, handleSearchKeyDown, handleFocus } = useTreeKeyboard({
    flatNodes: nodes,
    focusedId,
    selectedId: state.selectedId,
    isEditing: editingId !== null,
    setFocusedId: state.setFocusedId,
    setSelectedId: state.setSelectedId,
    setEditingId: state.setEditingId,
    canRenameById: view.canRenameById,
    expand: state.expand,
    collapse: state.collapse,
    scrollToIndex: view.scrollToIndex,
    onSelectChange: selection.handleSelectChange,
    canSelect,
    onNodeActivate,
    getNodeById: view.getNodeById,
    getNodeLabel: view.getNodeLabel,
    getNodeIndex,
  })

  const treeListId = `${treeId}-tree`
  const activeDescendantId =
    focusedId && getNodeIndex(focusedId) >= 0
      ? getTreeOptionId(treeId, focusedId)
      : undefined

  const { dropIndicator, handleDragStart, dropTargetProps } = useTreeDnd<TNode>(
    {
      ...props,
      enabled: enableDragDrop && !readOnly,
      flatNodes: nodes,
      getNodeById: view.getNodeById,
      getNodeData: dataSource.getNode,
      isDragging: draggedId !== null,
      setDragging: state.setDragging,
      itemHeight: view.itemHeight,
      treeRef,
      expand: state.expand,
    },
  )

  const { renderNodeActions, renderNodeLeading, onDrop, onRename } = props
  const { isNodeDisabled } = props
  const { getNodeById, getAncestorIds, getNodeLabel, getNodeIcon } = view
  const { getNodeDescription, itemHeight, canRenameById, scrollToIndex } = view
  const { handleSelectChange, handleHoverChange } = selection
  const contextValue = useMemo<TreeContextValue<TNode>>(
    () => ({
      dataSource,
      store,
      treeId,
      flatNodes: nodes,
      getNodeById,
      getNodeIndex,
      getAncestorIds,
      getNodeLabel,
      getNodeIcon,
      getNodeDescription,
      itemHeight,
      renderNodeActions,
      renderNodeLeading,
      enableDragDrop,
      readOnly,
      onDrop,
      onSelectChange: handleSelectChange,
      canSelect,
      isNodeDisabled,
      onHoverChange: handleHoverChange,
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
      nodes,
      getNodeById,
      getNodeIndex,
      getAncestorIds,
      getNodeLabel,
      getNodeIcon,
      getNodeDescription,
      itemHeight,
      renderNodeActions,
      renderNodeLeading,
      enableDragDrop,
      readOnly,
      onDrop,
      handleSelectChange,
      canSelect,
      isNodeDisabled,
      handleHoverChange,
      onRename,
      canRenameById,
      scrollToIndex,
      handleDragStart,
    ],
  )

  return (
    <TreeProvider value={contextValue}>
      <SharedTooltip>
        <div className={styles['container']}>
          {showSearch && (
            <TreeSearch
              onNavigateKeyDown={handleSearchKeyDown}
              controlsId={treeListId}
              activeDescendantId={activeDescendantId}
            />
          )}
          <div className={styles['viewport']}>
            <div
              ref={treeRef}
              id={treeListId}
              className={cx(styles['tree'], className)}
              role="tree"
              aria-label={intl.formatMessage(messages.treeLabel)}
              tabIndex={0}
              onKeyDown={handleKeyDown}
              onFocus={handleFocus}
              {...dropTargetProps}
            >
              <TreeList
                nodes={nodes}
                virtualizer={view.virtualizer}
                dropIndicator={dropIndicator}
              />
            </div>
            {nodes.length === 0 && (
              <div className={styles['emptyLayer']}>
                {emptyState ?? (
                  <TreeEmptyState filtering={Boolean(state.filterText)} />
                )}
              </div>
            )}
          </div>
        </div>
      </SharedTooltip>
    </TreeProvider>
  )
}

// Type assertion preserves generic type parameter
export const Tree = memo(TreeImpl) as typeof TreeImpl
