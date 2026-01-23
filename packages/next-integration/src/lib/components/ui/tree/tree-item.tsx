'use client';

import { ChevronRight } from '@untitledui/icons/ChevronRight';
import {
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  memo,
  type ReactNode,
  useCallback,
} from 'react';
import IconButton from '../icon-button/icon-button';
import styles from './styles.module.css';
import {
  useTreeActions,
  useTreeContext,
  useTreeNodeData,
  useTreeState,
} from './tree-context';
import type { FlatTreeNode } from './use-flat-tree';

interface TreeItemProps {
  node: FlatTreeNode;
  style?: React.CSSProperties;
  /** Callback when drag ends */
  onDragEnd?: () => void;
  /** Optional action buttons to render on the right side */
  actions?: ReactNode;
}

const INDENT_PER_LEVEL = 16;

export const TreeItem = memo(function TreeItem({
  node,
  style,
  onDragEnd,
  actions,
}: TreeItemProps) {
  const {
    getNodeLabel,
    getNodeIcon,
    enableDragDrop,
    readOnly,
    onSelectChange,
    onHoverChange,
    handleDragStart,
    treeRef,
  } = useTreeContext();
  const {
    selectedId,
    hoveredId,
    focusedId,
    filterText,
    isDragging,
    draggedId,
  } = useTreeState();
  const { toggleExpanded, setSelectedId, setHoveredId, setFocusedId } =
    useTreeActions();

  // Subscribe to node data changes to trigger re-renders when props change
  // The return value is not used directly - we use getNodeLabel/getNodeIcon from context
  useTreeNodeData(node.id);

  const label = getNodeLabel(node.id);
  const icon = getNodeIcon?.(node.id);
  const isSelected = selectedId === node.id;
  const isHovered = hoveredId === node.id;
  const isFocused = focusedId === node.id;
  const isBeingDragged = isDragging && draggedId === node.id;

  const handleClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      setSelectedId(node.id);
      setFocusedId(node.id);
      onSelectChange?.(node.id);
      // Keep focus on tree container, not individual items
      // This is crucial for virtualized trees where items can be removed from DOM
      treeRef.current?.focus();
    },
    [node.id, setSelectedId, setFocusedId, onSelectChange, treeRef],
  );

  const handleDoubleClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      if (node.hasChildren) {
        toggleExpanded(node.id);
      }
      // Keep focus on tree container
      treeRef.current?.focus();
    },
    [node.id, node.hasChildren, toggleExpanded, treeRef],
  );

  const handleExpandClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      toggleExpanded(node.id);
      // Keep focus on tree container after expanding/collapsing
      treeRef.current?.focus();
    },
    [node.id, toggleExpanded, treeRef],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Allow Enter/Space to select - handled by parent tree keyboard handler
      // This handler is just to satisfy accessibility requirements
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setSelectedId(node.id);
        setFocusedId(node.id);
        onSelectChange?.(node.id);
      }
    },
    [node.id, setSelectedId, setFocusedId, onSelectChange],
  );

  // Native drag start handler
  const onNativeDragStart = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      if (enableDragDrop && !readOnly && handleDragStart) {
        handleDragStart(e, node.id);
      }
    },
    [enableDragDrop, readOnly, handleDragStart, node.id],
  );

  // Native drag end handler
  const onNativeDragEnd = useCallback(() => {
    onDragEnd?.();
  }, [onDragEnd]);

  // Hover handlers
  const handleMouseEnter = useCallback(() => {
    setHoveredId(node.id);
    onHoverChange?.(node.id);
  }, [node.id, setHoveredId, onHoverChange]);

  const handleMouseLeave = useCallback(() => {
    setHoveredId(null);
    onHoverChange?.(null);
  }, [setHoveredId, onHoverChange]);

  const indentWidth = node.depth * INDENT_PER_LEVEL;
  const isDraggable = enableDragDrop && !readOnly;

  return (
    <div
      className={styles.item}
      style={style}
      data-selected={isSelected || undefined}
      data-hovered={isHovered || undefined}
      data-focused={isFocused || undefined}
      data-dragging={isBeingDragged || undefined}
      data-expanded={node.isExpanded || undefined}
      data-has-children={node.hasChildren || undefined}
      data-match={node.matchesFilter}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onKeyDown={handleKeyDown}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      role="treeitem"
      aria-expanded={node.hasChildren ? node.isExpanded : undefined}
      aria-selected={isSelected}
      aria-level={node.depth + 1}
      aria-setsize={node.siblingCount}
      aria-posinset={node.index + 1}
      tabIndex={-1} // Keep focus on tree container, not individual items
      draggable={isDraggable}
      onDragStart={isDraggable ? onNativeDragStart : undefined}
      onDragEnd={isDraggable ? onNativeDragEnd : undefined}
    >
      {/* Indentation */}
      <div className={styles.indent} style={{ width: indentWidth }} />

      {/* Expand/collapse button or placeholder */}
      {node.hasChildren ? (
        <IconButton
          className={styles.expandButton}
          onClick={handleExpandClick}
          data-expanded={node.isExpanded || undefined}
          aria-label={node.isExpanded ? 'Collapse' : 'Expand'}
          tabIndex={-1} // Not focusable - keyboard navigation handled by tree container
          variant="ghost"
          size="sm"
        >
          <ChevronRight className={styles.expandIcon} />
        </IconButton>
      ) : (
        <div className={styles.expandPlaceholder} />
      )}

      {/* Node icon */}
      {icon && <div className={styles.nodeIcon}>{icon}</div>}

      {/* Node label with optional highlight */}
      <span className={styles.label}>
        <HighlightedText text={label} highlight={filterText} />
      </span>

      {/* Action area for buttons */}
      {actions && (
        <div
          className={styles.actions}
          role="toolbar"
          aria-label="Actions"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          {actions}
        </div>
      )}
    </div>
  );
});

interface HighlightedTextProps {
  text: string;
  highlight: string;
}

function HighlightedText({ text, highlight }: HighlightedTextProps) {
  if (!highlight || highlight.trim() === '') {
    return <>{text}</>;
  }

  const normalizedHighlight = highlight.toLowerCase().trim();
  const lowerText = text.toLowerCase();
  const index = lowerText.indexOf(normalizedHighlight);

  if (index === -1) {
    return <>{text}</>;
  }

  const before = text.slice(0, index);
  const match = text.slice(index, index + highlight.trim().length);
  const after = text.slice(index + highlight.trim().length);

  return (
    <>
      {before}
      <mark className={styles.highlight}>{match}</mark>
      {after}
    </>
  );
}
