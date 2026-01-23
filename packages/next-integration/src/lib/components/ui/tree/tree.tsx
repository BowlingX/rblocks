'use client';

import { useVirtualizer } from '@tanstack/react-virtual';
import clsx from 'clsx';
import { type ReactNode, useCallback, useEffect, useMemo, useRef } from 'react';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/shallow';
import type {
  NodeData,
  PageDocument,
  SchemaRegistry,
} from '@/lib/cms/document';
import { usePortalContainer } from '../theme/ThemeProvider';
import styles from './styles.module.css';
import { type TreeDropEvent, TreeProvider } from './tree-context';
import { TreeDropIndicator } from './tree-drop-indicator';
import { TreeItem } from './tree-item';
import { TreeSearch } from './tree-search';
import { createTreeStore, type TreeStoreApi } from './tree-store';
import { useFlatTree } from './use-flat-tree';
import { useTreeDnd } from './use-tree-dnd';
import { useTreeKeyboard } from './use-tree-keyboard';

const ITEM_HEIGHT = 32;

export interface TreeProps<T extends SchemaRegistry> {
  /** The Yjs document containing the tree */
  doc: PageDocument<T>;
  /** Root node ID (defaults to 'root') */
  rootId?: string;
  /** Function to get display label for a node */
  getNodeLabel: (node: NodeData) => string;
  /** Function to get icon for a node */
  getNodeIcon?: (node: NodeData) => ReactNode;
  /** Controlled selected node ID */
  selectedId?: string | null;
  /** Callback when selection changes */
  onSelectChange?: (nodeId: string | null) => void;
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
  /** Read-only mode (no drag, no selection change) */
  readOnly?: boolean;
  /** Additional class name */
  className?: string;
  /** Default expanded node IDs (uncontrolled) */
  defaultExpandedIds?: string[];
}

export function Tree<T extends SchemaRegistry>({
  doc,
  rootId = 'root',
  getNodeLabel: getNodeLabelFromNode,
  getNodeIcon: getNodeIconFromNode,
  selectedId: controlledSelectedId,
  onSelectChange,
  expandedIds: controlledExpandedIds,
  onExpandedChange,
  showSearch = false,
  enableDragDrop = false,
  onDrop,
  readOnly = false,
  className,
  defaultExpandedIds,
}: TreeProps<T>) {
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

  // Sync controlled selectedId
  useEffect(() => {
    if (controlledSelectedId !== undefined) {
      setSelectedId(controlledSelectedId);
    }
  }, [controlledSelectedId, setSelectedId]);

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
      const node = doc.getNode(nodeId);
      if (!node) return nodeId;
      return getNodeLabelFromNode(node);
    },
    [doc, getNodeLabelFromNode],
  );

  // Get node icon wrapper
  const getNodeIcon = useMemo(() => {
    if (!getNodeIconFromNode) return undefined;
    return (nodeId: string): ReactNode => {
      const node = doc.getNode(nodeId);
      if (!node) return null;
      return getNodeIconFromNode(node);
    };
  }, [doc, getNodeIconFromNode]);

  // Build flat tree
  const {
    nodes,
    getAncestorIds,
    getNodeById,
    getNodeIndex,
    filterExpandedIds,
  } = useFlatTree(doc, {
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
  } = useTreeDnd({
    flatNodes: nodes,
    onDrop,
    getNodeById,
    getNodeIndex,
    setDragging,
    itemHeight: ITEM_HEIGHT,
    treeRef,
    expand, // Pass expand function for auto-expand on hover
    portalContainer, // Pass portal container for themed drag preview
  });

  // Focus management
  const handleFocus = useCallback(() => {
    // Set focus to first node if nothing is focused
    if (!focusedId && nodes.length > 0) {
      setFocusedId(nodes[0].id);
    }
  }, [focusedId, nodes, setFocusedId]);

  // Virtual items
  const virtualItems = virtualizer.getVirtualItems();

  return (
    <TreeProvider
      doc={doc}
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
        onFocus={handleFocus}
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
