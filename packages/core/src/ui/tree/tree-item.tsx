'use client'

import {
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type SyntheticEvent,
  memo,
  useCallback,
  useMemo,
} from 'react'

import { ChevronRight } from 'lucide-react'

import { IconButton } from '#ui/icon-button'

import type { FlatTreeNode } from './use-flat-tree.js'

import styles from './styles.module.css'
import {
  useTreeActions,
  useTreeContext,
  useTreeNodeData,
  useTreeStore,
} from './tree-context.js'

interface TreeItemProps {
  node: FlatTreeNode
  /** Vertical offset for virtualization (pixels) */
  offsetY: number
  /** Callback when drag ends */
  onDragEnd?: () => void
}

const INDENT_PER_LEVEL = 16
const ITEM_HEIGHT = 32

export const TreeItem = memo(function TreeItem({
  node,
  offsetY,
  onDragEnd,
}: TreeItemProps) {
  const {
    getNodeLabel,
    getNodeIcon,
    renderNodeActions,
    enableDragDrop,
    readOnly,
    onSelectChange,
    onHoverChange,
    handleDragStart,
    treeRef,
  } = useTreeContext()

  // Use granular selectors - only re-render when THIS node's state changes
  const isSelected = useTreeStore((s) => s.selectedId === node.id)
  const isHovered = useTreeStore((s) => s.hoveredId === node.id)
  const isFocused = useTreeStore((s) => s.focusedId === node.id)
  const isBeingDragged = useTreeStore(
    (s) => s.isDragging && s.draggedId === node.id,
  )
  const filterText = useTreeStore((s) => s.filterText)

  const { toggleExpanded, setSelectedId, setHoveredId, setFocusedId } =
    useTreeActions()

  // Subscribe to node data changes to trigger re-renders when props change
  // The return value is not used directly - we use getNodeLabel/getNodeIcon from context
  useTreeNodeData(node.id)

  const label = getNodeLabel(node.id)
  const icon = getNodeIcon?.(node.id)

  const handleClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation()
      setSelectedId(node.id)
      setFocusedId(node.id)
      onSelectChange?.(node.id)
      // Keep focus on tree container, not individual items
      // This is crucial for virtualized trees where items can be removed from DOM
      treeRef.current?.focus()
    },
    [node.id, setSelectedId, setFocusedId, onSelectChange, treeRef],
  )

  const handleDoubleClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation()
      if (node.hasChildren) {
        toggleExpanded(node.id)
      }
      // Keep focus on tree container
      treeRef.current?.focus()
    },
    [node.id, node.hasChildren, toggleExpanded, treeRef],
  )

  const handleExpandClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation()
      toggleExpanded(node.id)
      // Keep focus on tree container after expanding/collapsing
      treeRef.current?.focus()
    },
    [node.id, toggleExpanded, treeRef],
  )

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Allow Enter/Space to select - handled by parent tree keyboard handler
      // This handler is just to satisfy accessibility requirements
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        setSelectedId(node.id)
        setFocusedId(node.id)
        onSelectChange?.(node.id)
      }
    },
    [node.id, setSelectedId, setFocusedId, onSelectChange],
  )

  // Native drag start handler
  const onNativeDragStart = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      if (enableDragDrop && !readOnly && handleDragStart) {
        handleDragStart(e, node.id)
      }
    },
    [enableDragDrop, readOnly, handleDragStart, node.id],
  )

  // Native drag end handler
  const onNativeDragEnd = useCallback(() => {
    onDragEnd?.()
  }, [onDragEnd])

  // Hover handlers
  const handleMouseEnter = useCallback(() => {
    setHoveredId(node.id)
    onHoverChange?.(node.id)
  }, [node.id, setHoveredId, onHoverChange])

  const handleMouseLeave = useCallback(() => {
    setHoveredId(null)
    onHoverChange?.(null)
  }, [setHoveredId, onHoverChange])

  const stopPropagation = useCallback(
    (e: SyntheticEvent) => e.stopPropagation(),
    [],
  )

  const indentWidth = node.depth * INDENT_PER_LEVEL
  const isDraggable = enableDragDrop && !readOnly

  const indentStyle = useMemo<CSSProperties>(
    () => ({ width: indentWidth }),
    [indentWidth],
  )

  // Memoize style to prevent unnecessary re-renders
  const style = useMemo<CSSProperties>(
    () => ({
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: ITEM_HEIGHT,
      transform: `translateY(${offsetY}px)`,
    }),
    [offsetY],
  )

  return (
    <div
      className={styles['item']}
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
      <div className={styles['indent']} style={indentStyle} />

      {/* Expand/collapse button or placeholder */}
      {node.hasChildren ? (
        <IconButton
          className={styles['expandButton']}
          onClick={handleExpandClick}
          data-expanded={node.isExpanded || undefined}
          aria-label={node.isExpanded ? 'Collapse' : 'Expand'}
          tabIndex={-1} // Not focusable - keyboard navigation handled by tree container
          variant="ghost"
          size="sm"
        >
          <ChevronRight className={styles['expandIcon']} />
        </IconButton>
      ) : (
        <div className={styles['expandPlaceholder']} />
      )}

      {/* Node icon */}
      {icon && <div className={styles['nodeIcon']}>{icon}</div>}

      {/* Node label with optional highlight */}
      <span className={styles['label']}>
        <HighlightedText text={label} highlight={filterText} />
      </span>

      {/* Action area for buttons */}
      {renderNodeActions && (
        <div
          className={styles['actions']}
          role="toolbar"
          aria-label="Actions"
          onClick={stopPropagation}
          onKeyDown={stopPropagation}
        >
          {renderNodeActions(node.id)}
        </div>
      )}
    </div>
  )
})

interface HighlightedTextProps {
  text: string
  highlight: string
}

function HighlightedText({ text, highlight }: HighlightedTextProps) {
  if (!highlight || highlight.trim() === '') {
    return <>{text}</>
  }

  const normalizedHighlight = highlight.toLowerCase().trim()
  const lowerText = text.toLowerCase()
  const index = lowerText.indexOf(normalizedHighlight)

  if (index === -1) {
    return <>{text}</>
  }

  const before = text.slice(0, index)
  const match = text.slice(index, index + highlight.trim().length)
  const after = text.slice(index + highlight.trim().length)

  return (
    <>
      {before}
      <mark className={styles['highlight']}>{match}</mark>
      {after}
    </>
  )
}
