'use client'

import { type CSSProperties, type MouseEvent, memo, useMemo } from 'react'

import { cx } from 'cva'
import { ChevronRight } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'
import { truncate } from '#ui/shared/truncate.js'

import type { FlatTreeNode } from './use-flat-tree.js'

import { HighlightedText } from './highlighted-text.js'
import styles from './styles.module.css'
import { useTreeContext } from './tree-context.js'
import { useTreeNodeData, useTreeStore } from './tree-hooks.js'
import { TreeItemRenameInput } from './tree-item-rename-input.js'
import { messages } from './tree-item.lang.js'
import { getTreeOptionId } from './tree-option-id.js'
import { useTreeItemHandlers } from './use-tree-item-handlers.js'

interface TreeItemProps {
  node: FlatTreeNode
  /** Vertical offset for virtualization (pixels) */
  offsetY: number
}

const INDENT_PER_LEVEL = 16
const ITEM_HEIGHT = 32

function TreeItemExpander({
  node,
  onClick,
}: {
  node: FlatTreeNode
  onClick: (event: MouseEvent) => void
}) {
  const intl = useIntl()
  if (!node.hasChildren) {
    return <div className={styles['expandPlaceholder']} />
  }
  return (
    <IconButton
      className={styles['expandButton']}
      onClick={onClick}
      data-expanded={node.isExpanded || undefined}
      aria-label={intl.formatMessage(
        node.isExpanded ? messages.collapse : messages.expand,
      )}
      tabIndex={-1}
      variant="ghost"
      size="sm"
    >
      <ChevronRight className={styles['expandIcon']} />
    </IconButton>
  )
}

export const TreeItem = memo(function TreeItem({
  node,
  offsetY,
}: TreeItemProps) {
  const intl = useIntl()
  const {
    treeId,
    getNodeLabel,
    getNodeIcon,
    renderNodeActions,
    renderNodeLeading,
  } = useTreeContext()

  const isSelected = useTreeStore((s) => s.selectedId === node.id)
  const isHovered = useTreeStore((s) => s.hoveredId === node.id)
  const isFocused = useTreeStore((s) => s.focusedId === node.id)
  const isEditing = useTreeStore((s) => s.editingId === node.id)
  const isBeingDragged = useTreeStore(
    (s) => s.isDragging && s.draggedId === node.id,
  )
  const filterText = useTreeStore((s) => s.filterText)

  useTreeNodeData(node.id)

  const label = getNodeLabel(node.id)
  const icon = getNodeIcon?.(node.id)

  const {
    isDraggable,
    handleClick,
    handleDoubleClick,
    handleExpandClick,
    handleKeyDown,
    onNativeDragStart,
    handleMouseEnter,
    handleMouseLeave,
    stopPropagation,
    handleLeadingPointerDown,
    handleLeadingClick,
    handleRenameCommit,
    handleRenameCancel,
  } = useTreeItemHandlers({ node, isSelected, isEditing })

  const indentStyle = useMemo<CSSProperties>(
    () => ({ width: node.depth * INDENT_PER_LEVEL }),
    [node.depth],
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
      tabIndex={-1}
      draggable={isDraggable}
      onDragStart={isDraggable ? onNativeDragStart : undefined}
    >
      <div className={styles['indent']} style={indentStyle} />

      <TreeItemExpander node={node} onClick={handleExpandClick} />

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

      {icon && <div className={styles['nodeIcon']}>{icon}</div>}

      {isEditing ? (
        <TreeItemRenameInput
          initialLabel={label}
          onCommit={handleRenameCommit}
          onCancel={handleRenameCancel}
          ariaLabel={intl.formatMessage(messages.rename, { label })}
        />
      ) : (
        <span className={cx(styles['label'], truncate())}>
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
