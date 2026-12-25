'use client'

import { type ReactNode, memo, useId, useMemo, useRef } from 'react'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { Menu } from '#ui/menu'
import { SharedTooltip } from '#ui/tooltip'

import type { TreeDataSource, TreeNode } from './tree-data-source.js'
import type { FlatTreeNode } from './use-flat-tree.js'
import type { useTreeVirtualizer } from './use-tree-virtualizer.js'

import styles from './styles.module.css'
import {
  type TreeContextValue,
  type TreeNodeTone,
  TreeProvider,
} from './tree-context.js'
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
  /** A second, muted line under a node's label; rows grow to fit it */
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
  /** Colours a node's icon and label, e.g. those of a symbol. */
  getNodeTone?: (nodeId: string) => TreeNodeTone | undefined
  /**
   * Custom action for Enter/Space (or Enter from the search box) on the focused
   * node. Overrides the default select behaviour, e.g. checkable trees pass a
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

function useTreeModel<TNode extends TreeNode>(props: TreeProps<TNode>) {
  const treeRef = useRef<HTMLDivElement>(null)
  const treeId = useId()
  const { canSelect, onNodeActivate } = useEnabledNodes(props)
  const state = useSyncedTreeState(props)
  const view = useTreeView(props, state, treeRef)
  const selection = useTreeSelectionHandlers(props, state, view)
  const keyboard = useTreeKeyboard({
    flatNodes: view.nodes,
    focusedId: state.focusedId,
    selectedId: state.selectedId,
    isEditing: state.editingId !== null,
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
    getNodeIndex: view.getNodeIndex,
  })
  const dnd = useTreeDnd<TNode>({
    ...props,
    enabled: Boolean(props.enableDragDrop) && !props.readOnly,
    flatNodes: view.nodes,
    getNodeById: view.getNodeById,
    getNodeData: props.dataSource.getNode,
    isDragging: state.draggedId !== null,
    setDragging: state.setDragging,
    itemHeight: view.itemHeight,
    treeRef,
    expand: state.expand,
  })
  return { treeRef, treeId, canSelect, state, view, selection, keyboard, dnd }
}

type TreeModel = ReturnType<typeof useTreeModel>

function useTreeViewContext(view: TreeModel['view']) {
  return useMemo(
    () => ({
      flatNodes: view.nodes,
      getNodeById: view.getNodeById,
      getNodeIndex: view.getNodeIndex,
      getAncestorIds: view.getAncestorIds,
      getNodeLabel: view.getNodeLabel,
      getNodeIcon: view.getNodeIcon,
      getNodeDescription: view.getNodeDescription,
      itemHeight: view.itemHeight,
      canRenameById: view.canRenameById,
      scrollToIndex: view.scrollToIndex,
    }),
    [
      view.nodes,
      view.getNodeById,
      view.getNodeIndex,
      view.getAncestorIds,
      view.getNodeLabel,
      view.getNodeIcon,
      view.getNodeDescription,
      view.itemHeight,
      view.canRenameById,
      view.scrollToIndex,
    ],
  )
}

function useTreeContextValue<TNode extends TreeNode>(
  props: TreeProps<TNode>,
  {
    treeId,
    treeRef,
    canSelect,
    state,
    view,
    selection,
    dnd: { handleDragStart },
  }: TreeModel,
) {
  const viewContext = useTreeViewContext(view)
  return useMemo<TreeContextValue<TNode>>(
    () => ({
      ...viewContext,
      dataSource: props.dataSource,
      store: state.store,
      treeId,
      renderNodeActions: props.renderNodeActions,
      renderNodeLeading: props.renderNodeLeading,
      enableDragDrop: props.enableDragDrop ?? false,
      readOnly: props.readOnly ?? false,
      onDrop: props.onDrop,
      onSelectChange: selection.handleSelectChange,
      canSelect,
      isNodeDisabled: props.isNodeDisabled,
      getNodeTone: props.getNodeTone,
      onHoverChange: selection.handleHoverChange,
      onRename: props.onRename,
      treeRef,
      handleDragStart,
    }),
    [
      viewContext,
      props.dataSource,
      state.store,
      treeId,
      props.renderNodeActions,
      props.renderNodeLeading,
      props.enableDragDrop,
      props.readOnly,
      props.onDrop,
      selection.handleSelectChange,
      canSelect,
      props.isNodeDisabled,
      props.getNodeTone,
      selection.handleHoverChange,
      props.onRename,
      treeRef,
      handleDragStart,
    ],
  )
}

function activeOptionId(
  treeId: string,
  focusedId: string | null,
  getNodeIndex: (nodeId: string) => number,
) {
  return focusedId && getNodeIndex(focusedId) >= 0
    ? getTreeOptionId(treeId, focusedId)
    : undefined
}

function TreeImpl<TNode extends TreeNode = TreeNode>(props: TreeProps<TNode>) {
  const { showSearch = false, className, emptyState } = props
  const intl = useIntl()
  const model = useTreeModel(props)
  const { treeId, treeRef, state, view, keyboard, dnd } = model
  const contextValue = useTreeContextValue(props, model)
  const treeListId = `${treeId}-tree`

  return (
    <TreeProvider value={contextValue}>
      <SharedTooltip>
        <Menu.SharedMenu>
          <div className={styles['container']}>
            {showSearch && (
              <TreeSearch
                onNavigateKeyDown={keyboard.handleSearchKeyDown}
                controlsId={treeListId}
                activeDescendantId={activeOptionId(
                  treeId,
                  state.focusedId,
                  view.getNodeIndex,
                )}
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
                onKeyDown={keyboard.handleKeyDown}
                onFocus={keyboard.handleFocus}
                {...dnd.dropTargetProps}
              >
                <TreeList
                  nodes={view.nodes}
                  virtualizer={view.virtualizer}
                  dropIndicator={dnd.dropIndicator}
                />
              </div>
              {view.nodes.length === 0 && (
                <div className={styles['emptyLayer']}>
                  {emptyState ?? (
                    <TreeEmptyState filtering={Boolean(state.filterText)} />
                  )}
                </div>
              )}
            </div>
          </div>
        </Menu.SharedMenu>
      </SharedTooltip>
    </TreeProvider>
  )
}

// Type assertion preserves generic type parameter
export const Tree = memo(TreeImpl) as typeof TreeImpl
