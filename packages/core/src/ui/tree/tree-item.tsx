'use client'

import {
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type SyntheticEvent,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react'

import { ChevronRight } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'

import type { FlatTreeNode } from './use-flat-tree.js'

import styles from './styles.module.css'
import {
  getTreeOptionId,
  useTreeActions,
  useTreeContext,
  useTreeNodeData,
  useTreeStore,
} from './tree-context.js'
import { TreeItemRenameInput } from './tree-item-rename-input.js'
import { messages } from './tree-item.lang.js'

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
  const intl = useIntl()
  const {
    treeId,
    getNodeLabel,
    getNodeIcon,
    renderNodeActions,
    renderNodeLeading,
    enableDragDrop,
    readOnly,
    onSelectChange,
    onHoverChange,
    onRename,
    canRenameById,
    handleDragStart,
    treeRef,
  } = useTreeContext()

  const isSelected = useTreeStore((s) => s.selectedId === node.id)
  const isHovered = useTreeStore((s) => s.hoveredId === node.id)
  const isFocused = useTreeStore((s) => s.focusedId === node.id)
  const isEditing = useTreeStore((s) => s.editingId === node.id)
  const isBeingDragged = useTreeStore(
    (s) => s.isDragging && s.draggedId === node.id,
  )
  const filterText = useTreeStore((s) => s.filterText)

  const {
    toggleExpanded,
    setSelectedId,
    setHoveredId,
    setFocusedId,
    setEditingId,
  } = useTreeActions()

  // Subscribe to node data changes to trigger re-renders when props change
  // The return value is not used directly - we use getNodeLabel/getNodeIcon from context
  useTreeNodeData(node.id)

  const label = getNodeLabel(node.id)
  const icon = getNodeIcon?.(node.id)

  const pendingRenameTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  )

  const cancelPendingRename = useCallback(() => {
    if (pendingRenameTimerRef.current) {
      clearTimeout(pendingRenameTimerRef.current)
      pendingRenameTimerRef.current = null
    }
  }, [])

  useEffect(() => cancelPendingRename, [cancelPendingRename])

  const handleClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation()
      // Second click on an already-selected node enters inline-rename mode
      // (matches Finder/Explorer's two-click rename pattern). A double-click
      // arriving within the timer window cancels this and toggles expansion.
      const renameAllowed =
        Boolean(onRename) && (canRenameById?.(node.id) ?? true)
      if (isSelected && !isEditing && renameAllowed) {
        cancelPendingRename()
        pendingRenameTimerRef.current = setTimeout(() => {
          pendingRenameTimerRef.current = null
          setEditingId(node.id)
        }, 250)
        return
      }
      setSelectedId(node.id)
      setFocusedId(node.id)
      onSelectChange?.(node.id)
      // Keep focus on tree container, not individual items
      // This is crucial for virtualized trees where items can be removed from DOM
      treeRef.current?.focus()
    },
    [
      cancelPendingRename,
      canRenameById,
      isEditing,
      isSelected,
      node.id,
      onRename,
      onSelectChange,
      setEditingId,
      setFocusedId,
      setSelectedId,
      treeRef,
    ],
  )

  const handleDoubleClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation()
      cancelPendingRename()
      if (node.hasChildren) {
        toggleExpanded(node.id)
      }
      // Keep focus on tree container
      treeRef.current?.focus()
    },
    [cancelPendingRename, node.id, node.hasChildren, toggleExpanded, treeRef],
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
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        setSelectedId(node.id)
        setFocusedId(node.id)
        onSelectChange?.(node.id)
      }
    },
    [node.id, setSelectedId, setFocusedId, onSelectChange],
  )

  const onNativeDragStart = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      if (enableDragDrop && !readOnly && handleDragStart) {
        handleDragStart(e, node.id)
      }
    },
    [enableDragDrop, readOnly, handleDragStart, node.id],
  )

  const onNativeDragEnd = useCallback(() => {
    onDragEnd?.()
  }, [onDragEnd])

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

  const handleLeadingPointerDown = useCallback((e: PointerEvent) => {
    e.preventDefault()
  }, [])

  const handleLeadingClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation()
      setFocusedId(node.id)
      treeRef.current?.focus()
    },
    [node.id, setFocusedId, treeRef],
  )

  const handleRenameCommit = useCallback(
    (newLabel: string) => {
      onRename?.(node.id, newLabel)
      setEditingId(null)
      treeRef.current?.focus()
    },
    [node.id, onRename, setEditingId, treeRef],
  )

  const handleRenameCancel = useCallback(() => {
    setEditingId(null)
    treeRef.current?.focus()
  }, [setEditingId, treeRef])

  const indentWidth = node.depth * INDENT_PER_LEVEL
  const isDraggable = enableDragDrop && !readOnly

  const indentStyle = useMemo<CSSProperties>(
    () => ({ width: indentWidth }),
    [indentWidth],
  )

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
      id={getTreeOptionId(treeId, node.id)}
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

      {renderNodeLeading && (
        <div
          className={styles['leading']}
          role="presentation"
          onPointerDown={handleLeadingPointerDown}
          onClick={handleLeadingClick}
          onKeyDown={stopPropagation}
        >
          {renderNodeLeading(node.id)}
        </div>
      )}

      {/* Node icon */}
      {icon && <div className={styles['nodeIcon']}>{icon}</div>}

      {/* Node label or inline-rename input */}
      {isEditing ? (
        <TreeItemRenameInput
          initialLabel={label}
          onCommit={handleRenameCommit}
          onCancel={handleRenameCancel}
          ariaLabel={`Rename ${label}`}
        />
      ) : (
        <span className={styles['label']}>
          <HighlightedText text={label} highlight={filterText} />
        </span>
      )}

      {renderNodeActions && (
        <div
          className={styles['actions']}
          tabIndex={-1}
          role="toolbar"
          aria-label={intl.formatMessage(messages.actions)}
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
