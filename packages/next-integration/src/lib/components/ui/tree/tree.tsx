'use client';

import { useVirtualizer } from '@tanstack/react-virtual';
import clsx from 'clsx';
import {
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/shallow';
import { usePortalContainer } from '../theme/ThemeProvider';
import styles from './styles.module.css';
import { type TreeDropEvent, TreeProvider } from './tree-context';
import type { TreeDataSource, TreeNode } from './tree-data-source';
import { TreeDropIndicator } from './tree-drop-indicator';
import { TreeItem } from './tree-item';
import { TreeSearch } from './tree-search';
import { createTreeStore, type TreeStoreApi } from './tree-store';
import { useFlatTree } from './use-flat-tree';
import { useTreeDnd } from './use-tree-dnd';
import { useTreeKeyboard } from './use-tree-keyboard';

const ITEM_HEIGHT = 32;

export type NodePosition = 'before' | 'after' | 'inside';

export interface TreeProps<TNode extends TreeNode = TreeNode> {
  /** The data source providing tree data */
  dataSource: TreeDataSource<TNode>;
  /** Root node ID (defaults to 'root') */
  rootId?: string;
  /** Function to get display label for a node */
  getNodeLabel: (node: TNode) => string;
  /** Function to get icon for a node */
  getNodeIcon?: (node: TNode) => ReactNode;
  /** Controlled selected node ID */
  selectedId?: string | null;
  /** Callback when selection changes */
  onSelectChange?: (nodeId: string | null) => void;
  /** Controlled hovered node ID */
  hoveredId?: string | null;
  /** Callback when hover changes */
  onHoverChange?: (nodeId: string | null) => void;
  /** Controlled expanded node IDs */
  expandedIds?: Set<string>;
  /** Callback when expanded state changes */
  onExpandedChange?: (expandedIds: Set<string>) => void;
  /** Show search input */
  showSearch?: boolean;
  /** Enable drag and drop reordering */
  enableDragDrop?: boolean;
  /** Callback when drop occurs */
  onDrop?: (event: TreeDropEvent) => void;
  /** Check if a node can be dragged (defaults to true) */
  canDrag?: (node: TNode) => boolean;
  /** Check if a drop operation is allowed */
  canDrop?: (targetNode: TNode, position: NodePosition) => boolean;
  /** Read-only mode (no drag, no selection change) */
  readOnly?: boolean;
  /** Additional class name */
  className?: string;
  /** Default expanded node IDs (uncontrolled) */
  defaultExpandedIds?: string[];
}

function TreeImpl<TNode extends TreeNode = TreeNode>({
  dataSource,
  rootId = 'root',
  getNodeLabel: getNodeLabelFromNode,
  getNodeIcon: getNodeIconFromNode,
  selectedId: controlledSelectedId,
  onSelectChange,
  hoveredId: controlledHoveredId,
  onHoverChange,
  expandedIds: controlledExpandedIds,
  onExpandedChange,
  showSearch = false,
  enableDragDrop = false,
  onDrop,
  canDrag: canDragNode,
  canDrop,
  readOnly = false,
  className,
  defaultExpandedIds,
}: TreeProps<TNode>) {
  const treeRef = useRef<HTMLDivElement>(null);
  const portalContainer = usePortalContainer();

  // Create store once
  const storeRef = useRef<TreeStoreApi | null>(null);
  if (!storeRef.current) {
    storeRef.current = createTreeStore(defaultExpandedIds);
  }
  const store = storeRef.current;

  // Get state from store
  const { expandedIds, selectedId, focusedId, filterText } = useStore(
    store,
    useShallow((s) => ({
      expandedIds: s.expandedIds,
      selectedId: s.selectedId,
      focusedId: s.focusedId,
      filterText: s.filterText,
    })),
  );

  const {
    setExpanded,
    expand,
    collapse,
    expandAncestors,
    setSelectedId,
    setHoveredId,
    setFocusedId,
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
      setDragging: s.setDragging,
    })),
  );

  // Track internal selections to avoid scrolling when user clicks within tree
  const internalSelectionRef = useRef<string | null>(null);
  const initialScrollDoneRef = useRef(false);

  // Wrap onSelectChange to track internal selections
  const handleSelectChange = useCallback(
    (id: string | null) => {
      internalSelectionRef.current = id;
      onSelectChange?.(id);
    },
    [onSelectChange],
  );

  // Wrap onHoverChange
  const handleHoverChange = useCallback(
    (id: string | null) => {
      setHoveredId(id);
      onHoverChange?.(id);
    },
    [onHoverChange, setHoveredId],
  );

  // Sync controlled selectedId
  useEffect(() => {
    if (controlledSelectedId !== undefined) {
      setSelectedId(controlledSelectedId);
    }
  }, [controlledSelectedId, setSelectedId]);

  // Sync controlled hoveredId
  useEffect(() => {
    if (controlledHoveredId !== undefined) {
      setHoveredId(controlledHoveredId);
    }
  }, [controlledHoveredId, setHoveredId]);

  // Sync controlled expandedIds
  useEffect(() => {
    if (controlledExpandedIds !== undefined) {
      setExpanded(Array.from(controlledExpandedIds));
    }
  }, [controlledExpandedIds, setExpanded]);

  // Notify parent of expanded state changes
  useEffect(() => {
    if (onExpandedChange && !controlledExpandedIds) {
      onExpandedChange(expandedIds);
    }
  }, [expandedIds, onExpandedChange, controlledExpandedIds]);

  // Get node label wrapper that takes nodeId and looks up the node
  const getNodeLabel = useCallback(
    (nodeId: string): string => {
      const node = dataSource.getNode(nodeId);
      if (!node) return nodeId;
      return getNodeLabelFromNode(node);
    },
    [dataSource, getNodeLabelFromNode],
  );

  // Get node icon wrapper
  const getNodeIcon = useMemo(() => {
    if (!getNodeIconFromNode) return undefined;
    return (nodeId: string): ReactNode => {
      const node = dataSource.getNode(nodeId);
      if (!node) return null;
      return getNodeIconFromNode(node);
    };
  }, [dataSource, getNodeIconFromNode]);

  // Build flat tree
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
  });

  // Auto-expand nodes when filter matches - only expand if not already expanded
  // This prevents infinite loops when the filter causes ancestors to be expanded
  const filterExpandedIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (filterExpandedIds.size > 0) {
      // Only expand IDs that are not already expanded
      const needsExpansion = Array.from(filterExpandedIds).filter(
        (id) => !expandedIds.has(id) && !filterExpandedIdsRef.current.has(id),
      );

      if (needsExpansion.length > 0) {
        // Track what we're about to expand to prevent re-expansion
        for (const id of needsExpansion) {
          filterExpandedIdsRef.current.add(id);
        }
        expandAncestors(needsExpansion);
      }
    } else {
      // Clear tracking when filter is cleared
      filterExpandedIdsRef.current.clear();
    }
  }, [filterExpandedIds, expandedIds, expandAncestors]);

  // Virtualizer
  const virtualizer = useVirtualizer({
    count: nodes.length,
    getScrollElement: () => treeRef.current,
    estimateSize: () => ITEM_HEIGHT,
    overscan: 10, // Increased to reduce issues with keyboard navigation to virtualized nodes
  });

  const scrollToIndex = useCallback(
    (index: number) => {
      // Use 'auto' align with instant behavior for reliable keyboard navigation
      virtualizer.scrollToIndex(index, {
        align: 'auto',
        behavior: 'auto', // Instant scroll to avoid race conditions
      });
    },
    [virtualizer],
  );

  // Scroll to selected node when controlled selection changes from parent (not from internal click)
  const lastScrolledToIdRef = useRef<string | null>(null);
  useEffect(() => {
    // Only process if:
    // 1. There's a controlled selection
    // 2. It's different from what we last scrolled to
    // 3. Selection wasn't made internally (user clicking within tree)
    if (
      controlledSelectedId &&
      controlledSelectedId !== lastScrolledToIdRef.current
    ) {
      // Check if this selection was made internally
      const wasInternalSelection =
        internalSelectionRef.current === controlledSelectedId;

      // Clear the internal selection tracker
      internalSelectionRef.current = null;

      // Skip processing for internal selections
      if (wasInternalSelection) {
        lastScrolledToIdRef.current = controlledSelectedId;
        return;
      }

      const index = getNodeIndex(controlledSelectedId);

      // If node is not visible, expand its ancestors first
      if (index === -1) {
        const ancestors = getAncestorIds(controlledSelectedId);
        if (ancestors.length > 0) {
          expandAncestors(ancestors);
        }
        // Don't update lastScrolledToIdRef yet - let the next render handle scrolling
        return;
      }

      lastScrolledToIdRef.current = controlledSelectedId;
      // Use requestAnimationFrame to ensure virtualizer is ready
      requestAnimationFrame(() => {
        // Use 'center' for external/initial selection to place node in middle of viewport
        virtualizer.scrollToIndex(index, {
          align: 'center',
          behavior: 'auto',
        });
      });
      // Also set focus on initial scroll
      if (!initialScrollDoneRef.current) {
        setFocusedId(controlledSelectedId);
        initialScrollDoneRef.current = true;
      }
    }
  }, [
    controlledSelectedId,
    getNodeIndex,
    getAncestorIds,
    expandAncestors,
    virtualizer,
    setFocusedId,
  ]);

  // Keyboard navigation
  const { handleKeyDown } = useTreeKeyboard({
    flatNodes: nodes,
    focusedId,
    selectedId,
    setFocusedId,
    setSelectedId,
    expand,
    collapse,
    scrollToIndex,
    onSelectChange: handleSelectChange,
    getNodeById,
    getNodeIndex,
  });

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
  });

  // Virtual items
  const virtualItems = virtualizer.getVirtualItems();

  return (
    <TreeProvider
      dataSource={dataSource}
      store={store}
      flatNodes={nodes}
      getNodeById={getNodeById}
      getNodeIndex={getNodeIndex}
      getAncestorIds={getAncestorIds}
      getNodeLabel={getNodeLabel}
      getNodeIcon={getNodeIcon}
      enableDragDrop={enableDragDrop}
      readOnly={readOnly}
      onDrop={onDrop}
      onSelectChange={handleSelectChange}
      onHoverChange={handleHoverChange}
      scrollToIndex={scrollToIndex}
      treeRef={treeRef}
      handleDragStart={handleDragStart}
    >
      {showSearch && <TreeSearch />}
      <div
        ref={treeRef}
        className={clsx(styles.tree, className)}
        role="tree"
        aria-label="Tree"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onDragOver={enableDragDrop && !readOnly ? handleDragOver : undefined}
        onDragLeave={enableDragDrop && !readOnly ? handleDragLeave : undefined}
        onDrop={enableDragDrop && !readOnly ? handleDrop : undefined}
      >
        <div
          className={styles.listContainer}
          style={{
            height: virtualizer.getTotalSize(),
          }}
        >
          {virtualItems.map((virtualItem) => {
            const node = nodes[virtualItem.index];
            return (
              <TreeItem
                key={node.id}
                node={node}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: ITEM_HEIGHT,
                  transform: `translateY(${virtualItem.start}px)`,
                }}
                onDragEnd={handleDragEnd}
              />
            );
          })}

          {/* Drop indicator */}
          {dropIndicator && <TreeDropIndicator indicator={dropIndicator} />}
        </div>

        {/* Empty state */}
        {nodes.length === 0 && (
          <div className={styles.emptyState}>
            {filterText ? 'No matching items' : 'No items'}
          </div>
        )}
      </div>
    </TreeProvider>
  );
}

// Wrap in memo to prevent re-renders when parent re-renders but props haven't changed
// Type assertion preserves generic type parameter
export const Tree = memo(TreeImpl) as typeof TreeImpl;
