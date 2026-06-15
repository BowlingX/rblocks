'use client'

import {
  type ReactNode,
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
} from 'react'

import { useVirtualizer } from '@tanstack/react-virtual'
import { cx } from 'cva'
import { useIntl } from 'react-intl'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/shallow'

import { usePortalContainer } from '#ui/theme'

import type { TreeDataSource, TreeNode } from './tree-data-source.js'

import styles from './styles.module.css'
import {
  type TreeDropEvent,
  TreeProvider,
  getTreeOptionId,
} from './tree-context.js'
import { TreeDropIndicator } from './tree-drop-indicator.js'
import { TreeItem } from './tree-item.js'
import { TreeSearch } from './tree-search.js'
import { type TreeStoreApi, createTreeStore } from './tree-store.js'
import { messages } from './tree.lang.js'
import { useFlatTree } from './use-flat-tree.js'
import { useTreeDnd } from './use-tree-dnd.js'
import { useTreeKeyboard } from './use-tree-keyboard.js'

const ITEM_HEIGHT = 32

export type NodePosition = 'before' | 'after' | 'inside'

export interface TreeProps<TNode extends TreeNode = TreeNode> {
  /** The data source providing tree data */
  dataSource: TreeDataSource<TNode>
  /** Root node ID (defaults to 'root') */
  rootId?: string
  /** Function to get display label for a node */
  getNodeLabel: (node: TNode) => string
  /** Function to get icon for a node */
  getNodeIcon?: (node: TNode) => ReactNode
  /** Controlled selected node ID */
  selectedId?: string | null
  /** Callback when selection changes */
  onSelectChange?: (nodeId: string | null) => void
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
  /** Callback when drop occurs */
  onDrop?: (event: TreeDropEvent) => void
  /** Callback when a tree-initiated drag starts. Provides the dragged node ID. */
  onDragStartNode?: (nodeId: string) => void
  /** Callback when a tree-initiated drag ends (drop, cancel, or leave). */
  onDragEnd?: () => void
  /** Check if a node can be dragged (defaults to true) */
  canDrag?: (node: TNode) => boolean
  /**
   * Check if a drop operation is allowed. `draggedId` is the id of the node
   * being moved, or `null` for an external create drag.
   */
  canDrop?: (
    targetNode: TNode,
    position: NodePosition,
    draggedId: string | null,
  ) => boolean
  /** MIME type written to `dataTransfer` on drag start (defaults to a node move). */
  dragMoveType?: string
  /**
   * Decide whether an incoming drag is acceptable from its `dataTransfer.types`.
   * Defaults to accepting node moves and component creates.
   */
  acceptDrag?: (types: readonly string[]) => boolean
  /** Read-only mode (no drag, no selection change) */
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

function TreeImpl<TNode extends TreeNode = TreeNode>({
  dataSource,
  rootId = 'root',
  getNodeLabel: getNodeLabelFromNode,
  getNodeIcon: getNodeIconFromNode,
  selectedId: controlledSelectedId,
  onSelectChange,
  onNodeActivate,
  hoveredId: controlledHoveredId,
  onHoverChange,
  expandedIds: controlledExpandedIds,
  onExpandedChange,
  showSearch = false,
  enableDragDrop = false,
  onDrop,
  onDragStartNode,
  onDragEnd,
  canDrag: canDragNode,
  canDrop,
  dragMoveType,
  acceptDrag,
  renderNodeActions,
  renderNodeLeading,
  readOnly = false,
  className,
  defaultExpandedIds,
  editingId: controlledEditingId,
  onEditingIdChange,
  onRename,
  canRename,
  emptyState,
}: TreeProps<TNode>) {
  const intl = useIntl()
  const treeRef = useRef<HTMLDivElement>(null)
  const portalContainer = usePortalContainer()
  const treeId = useId()

  const storeRef = useRef<TreeStoreApi | null>(null)
  if (!storeRef.current) {
    storeRef.current = createTreeStore(defaultExpandedIds)
  }
  const store = storeRef.current

  const { expandedIds, selectedId, focusedId, editingId, filterText } =
    useStore(
      store,
      useShallow((s) => ({
        expandedIds: s.expandedIds,
        selectedId: s.selectedId,
        focusedId: s.focusedId,
        editingId: s.editingId,
        filterText: s.filterText,
      })),
    )

  const {
    setExpanded,
    expand,
    collapse,
    expandAncestors,
    setSelectedId,
    setHoveredId,
    setFocusedId,
    setEditingId,
    setDragging,
  } = useStore(
    store,
    useShallow((s) => ({
      setExpanded: s.setExpanded,
      expand: s.expand,
      collapse: s.collapse,
      expandAncestors: s.expandAncestors,
      setSelectedId: s.setSelectedId,
      setHoveredId: s.setHoveredId,
      setFocusedId: s.setFocusedId,
      setEditingId: s.setEditingId,
      setDragging: s.setDragging,
    })),
  )

  // Track internal selections to avoid scrolling when user clicks within tree
  const internalSelectionRef = useRef<string | null>(null)
  const initialScrollDoneRef = useRef(false)

  const handleSelectChange = useCallback(
    (id: string | null) => {
      internalSelectionRef.current = id
      onSelectChange?.(id)
    },
    [onSelectChange],
  )

  const handleHoverChange = useCallback(
    (id: string | null) => {
      setHoveredId(id)
      onHoverChange?.(id)
    },
    [onHoverChange, setHoveredId],
  )

  useEffect(() => {
    if (controlledSelectedId !== undefined) {
      setSelectedId(controlledSelectedId)
    }
  }, [controlledSelectedId, setSelectedId])

  useEffect(() => {
    if (controlledHoveredId !== undefined) {
      setHoveredId(controlledHoveredId)
    }
  }, [controlledHoveredId, setHoveredId])

  useEffect(() => {
    if (controlledExpandedIds !== undefined) {
      setExpanded(Array.from(controlledExpandedIds))
    }
  }, [controlledExpandedIds, setExpanded])

  useEffect(() => {
    if (controlledEditingId !== undefined) {
      setEditingId(controlledEditingId)
    }
  }, [controlledEditingId, setEditingId])

  // Notify parent of editing-id changes (uncontrolled)
  useEffect(() => {
    if (onEditingIdChange && controlledEditingId === undefined) {
      onEditingIdChange(editingId)
    }
  }, [editingId, onEditingIdChange, controlledEditingId])

  useEffect(() => {
    if (onExpandedChange && !controlledExpandedIds) {
      onExpandedChange(expandedIds)
    }
  }, [expandedIds, onExpandedChange, controlledExpandedIds])

  const getNodeLabel = useCallback(
    (nodeId: string): string => {
      const node = dataSource.getNode(nodeId)
      if (!node) return nodeId
      return getNodeLabelFromNode(node)
    },
    [dataSource, getNodeLabelFromNode],
  )

  const getNodeIcon = useMemo(() => {
    if (!getNodeIconFromNode) return
    return (nodeId: string): ReactNode => {
      const node = dataSource.getNode(nodeId)
      if (!node) return null
      return getNodeIconFromNode(node)
    }
  }, [dataSource, getNodeIconFromNode])

  // Wrap canRename to look up the node by id
  const canRenameById = useMemo(() => {
    if (!onRename) return
    if (!canRename) return () => true
    return (nodeId: string): boolean => {
      const node = dataSource.getNode(nodeId)
      return node ? canRename(node) : false
    }
  }, [canRename, dataSource, onRename])

  const {
    nodes,
    getAncestorIds,
    getNodeById,
    getNodeIndex,
    filterExpandedIds,
  } = useFlatTree(dataSource, {
    expandedIds,
    filterText,
    rootId,
    getNodeLabel,
  })

  // Auto-expand nodes when filter matches - only expand if not already expanded
  // This prevents infinite loops when the filter causes ancestors to be expanded
  const filterExpandedIdsRef = useRef<Set<string>>(new Set())
  useEffect(() => {
    if (filterExpandedIds.size > 0) {
      // Only expand IDs that are not already expanded
      const needsExpansion = Array.from(filterExpandedIds).filter(
        (id) => !expandedIds.has(id) && !filterExpandedIdsRef.current.has(id),
      )

      if (needsExpansion.length > 0) {
        // Track what we're about to expand to prevent re-expansion
        for (const id of needsExpansion) {
          filterExpandedIdsRef.current.add(id)
        }
        expandAncestors(needsExpansion)
      }
    } else {
      // Clear tracking when filter is cleared
      filterExpandedIdsRef.current.clear()
    }
  }, [filterExpandedIds, expandedIds, expandAncestors])

  const virtualizer = useVirtualizer({
    count: nodes.length,
    getScrollElement: () => treeRef.current,
    estimateSize: () => ITEM_HEIGHT,
    overscan: 10, // Increased to reduce issues with keyboard navigation to virtualized nodes
  })

  const scrollToIndex = useCallback(
    (index: number) => {
      // Use 'auto' align with instant behavior for reliable keyboard navigation
      virtualizer.scrollToIndex(index, {
        align: 'auto',
        behavior: 'auto', // Instant scroll to avoid race conditions
      })
    },
    [virtualizer],
  )

  // Scroll to selected node when controlled selection changes from parent (not from internal click)
  const lastScrolledToIdRef = useRef<string | null>(null)
  useEffect(() => {
    if (
      controlledSelectedId &&
      controlledSelectedId !== lastScrolledToIdRef.current
    ) {
      const wasInternalSelection =
        internalSelectionRef.current === controlledSelectedId

      // Clear the internal selection tracker
      internalSelectionRef.current = null

      // Skip processing for internal selections
      if (wasInternalSelection) {
        lastScrolledToIdRef.current = controlledSelectedId
        return
      }

      const index = getNodeIndex(controlledSelectedId)

      // If node is not visible, expand its ancestors first
      if (index === -1) {
        const ancestors = getAncestorIds(controlledSelectedId)
        if (ancestors.length > 0) {
          expandAncestors(ancestors)
        }
        // Don't update lastScrolledToIdRef yet - let the next render handle scrolling
        return
      }

      lastScrolledToIdRef.current = controlledSelectedId
      // Use requestAnimationFrame to ensure virtualizer is ready
      requestAnimationFrame(() => {
        // Use 'center' for external/initial selection to place node in middle of viewport
        virtualizer.scrollToIndex(index, {
          align: 'center',
          behavior: 'auto',
        })
      })
      // Also set focus on initial scroll
      if (!initialScrollDoneRef.current) {
        setFocusedId(controlledSelectedId)
        initialScrollDoneRef.current = true
      }
    }
  }, [
    controlledSelectedId,
    getNodeIndex,
    getAncestorIds,
    expandAncestors,
    virtualizer,
    setFocusedId,
  ])

  // Keyboard navigation
  const { handleKeyDown, handleSearchKeyDown, handleFocus } = useTreeKeyboard({
    flatNodes: nodes,
    focusedId,
    selectedId,
    isEditing: editingId !== null,
    setFocusedId,
    setSelectedId,
    setEditingId,
    canRenameById,
    expand,
    collapse,
    scrollToIndex,
    onSelectChange: handleSelectChange,
    onNodeActivate,
    getNodeById,
    getNodeIndex,
  })

  const treeListId = `${treeId}-tree`
  const activeDescendantId =
    focusedId && getNodeIndex(focusedId) >= 0
      ? getTreeOptionId(treeId, focusedId)
      : undefined

  // Native drag and drop
  const {
    dropIndicator,
    handleDragStart,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleDragEnd,
  } = useTreeDnd<TNode>({
    flatNodes: nodes,
    onDrop,
    onDragStartNode,
    onDragEnd,
    getNodeById,
    getNodeData: dataSource.getNode,
    getNodeIndex,
    setDragging,
    itemHeight: ITEM_HEIGHT,
    treeRef,
    expand,
    portalContainer,
    canDrag: canDragNode,
    canDrop,
    dragMoveType,
    acceptDrag,
  })

  const virtualItems = virtualizer.getVirtualItems()
  const totalSize = virtualizer.getTotalSize()
  const listContainerStyle = useMemo(() => ({ height: totalSize }), [totalSize])

  return (
    <TreeProvider
      dataSource={dataSource}
      store={store}
      treeId={treeId}
      flatNodes={nodes}
      getNodeById={getNodeById}
      getNodeIndex={getNodeIndex}
      getAncestorIds={getAncestorIds}
      getNodeLabel={getNodeLabel}
      getNodeIcon={getNodeIcon}
      renderNodeActions={renderNodeActions}
      renderNodeLeading={renderNodeLeading}
      enableDragDrop={enableDragDrop}
      readOnly={readOnly}
      onDrop={onDrop}
      onSelectChange={handleSelectChange}
      onHoverChange={handleHoverChange}
      onRename={onRename}
      canRenameById={canRenameById}
      scrollToIndex={scrollToIndex}
      treeRef={treeRef}
      handleDragStart={handleDragStart}
    >
      <div className={styles['container']}>
        {showSearch && (
          <TreeSearch
            onNavigateKeyDown={handleSearchKeyDown}
            controlsId={treeListId}
            activeDescendantId={activeDescendantId}
          />
        )}
        <div
          ref={treeRef}
          id={treeListId}
          className={cx(styles['tree'], className)}
          role="tree"
          aria-label={intl.formatMessage(messages.treeLabel)}
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          onDragOver={enableDragDrop && !readOnly ? handleDragOver : undefined}
          onDragLeave={
            enableDragDrop && !readOnly ? handleDragLeave : undefined
          }
          onDrop={enableDragDrop && !readOnly ? handleDrop : undefined}
        >
          <div className={styles['listContainer']} style={listContainerStyle}>
            {virtualItems.map((virtualItem) => {
              const node = nodes[virtualItem.index]
              if (!node) return null
              return (
                <TreeItem
                  key={node.id}
                  node={node}
                  offsetY={virtualItem.start}
                  onDragEnd={handleDragEnd}
                />
              )
            })}

            {/* Drop indicator */}
            {dropIndicator && <TreeDropIndicator indicator={dropIndicator} />}
          </div>

          {/* Empty state */}
          {nodes.length === 0 &&
            (emptyState ?? (
              <div className={styles['emptyState']}>
                {intl.formatMessage(
                  filterText ? messages.noMatchingItems : messages.noItems,
                )}
              </div>
            ))}
        </div>
      </div>
    </TreeProvider>
  )
}

// Type assertion preserves generic type parameter
export const Tree = memo(TreeImpl) as typeof TreeImpl
