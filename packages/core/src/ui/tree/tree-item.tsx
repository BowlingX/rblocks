'use client'

import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type SyntheticEvent,
  memo,
  useCallback,
  useMemo,
} from 'react'

import { cx } from 'cva'
import { ChevronRight } from 'lucide-react'
import { useIntl } from 'react-intl'
import { useShallow } from 'zustand/shallow'

import { IconButton } from '#ui/icon-button'
import { truncate } from '#ui/shared/truncate.js'
import { Text } from '#ui/text'

import type { FlatTreeNode } from './use-flat-tree.js'

import { HighlightedText } from './highlighted-text.js'
import styles from './styles.module.css'
import { useTreeContext } from './tree-context.js'
import { useTreeActions, useTreeNodeData, useTreeStore } from './tree-hooks.js'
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

function TreeItemExpander({ node }: { node: FlatTreeNode }) {
  const intl = useIntl()
  const { treeRef } = useTreeContext()
  const { toggleExpanded } = useTreeActions()

  const handleClick = useCallback(
    (event: MouseEvent) => {
      event.stopPropagation()
      toggleExpanded(node.id)
      treeRef.current?.focus()
    },
    [node.id, toggleExpanded, treeRef],
  )

  if (!node.hasChildren) {
    return <div className={styles['expandPlaceholder']} />
  }
  return (
    <IconButton
      className={styles['expandButton']}
      onClick={handleClick}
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

const stopPropagation = (event: SyntheticEvent) => event.stopPropagation()
const preventDefault = (event: SyntheticEvent) => event.preventDefault()

function handleActionsKeyDown(event: KeyboardEvent<HTMLElement>) {
  event.stopPropagation()
  if (
    event.key === 'ArrowLeft' &&
    event.currentTarget.contains(event.target as Node)
  ) {
    event.preventDefault()
    event.currentTarget.closest<HTMLElement>('[role="tree"]')?.focus()
  }
}

function TreeItemLeading({ nodeId }: { nodeId: string }) {
  const { renderNodeLeading, treeRef } = useTreeContext()
  const { setFocusedId } = useTreeActions()

  const handleClick = useCallback(
    (event: MouseEvent) => {
      event.stopPropagation()
      setFocusedId(nodeId)
      treeRef.current?.focus()
    },
    [nodeId, setFocusedId, treeRef],
  )

  if (!renderNodeLeading) return null
  return (
    <div
      className={styles['leading']}
      role="presentation"
      onPointerDown={preventDefault}
      onClick={handleClick}
      onDoubleClick={stopPropagation}
      onKeyDown={stopPropagation}
    >
      {renderNodeLeading(nodeId)}
    </div>
  )
}

function TreeItemLabel({
  nodeId,
  label,
  isEditing,
}: {
  nodeId: string
  label: string
  isEditing: boolean
}) {
  const intl = useIntl()
  const { onRename, treeRef, getNodeDescription } = useTreeContext()
  const { setEditingId } = useTreeActions()
  const filterText = useTreeStore((s) => s.filterText)

  const handleCancel = useCallback(() => {
    setEditingId(null)
    treeRef.current?.focus()
  }, [setEditingId, treeRef])

  const handleCommit = useCallback(
    (newLabel: string) => {
      onRename?.(nodeId, newLabel)
      handleCancel()
    },
    [nodeId, onRename, handleCancel],
  )

  if (!isEditing) {
    const highlighted = <HighlightedText text={label} highlight={filterText} />
    if (!getNodeDescription) {
      return (
        <span className={cx(styles['label'], truncate())}>{highlighted}</span>
      )
    }
    return (
      <span className={styles['describedLabel']}>
        <span className={truncate()}>{highlighted}</span>
        <Text render={<span />} variant="secondary" size="sm" truncate>
          {getNodeDescription(nodeId)}
        </Text>
      </span>
    )
  }
  return (
    <TreeItemRenameInput
      initialLabel={label}
      onCommit={handleCommit}
      onCancel={handleCancel}
      ariaLabel={intl.formatMessage(messages.rename, { label })}
    />
  )
}

function TreeItemActions({ nodeId }: { nodeId: string }) {
  const intl = useIntl()
  const { renderNodeActions } = useTreeContext()
  if (!renderNodeActions) return null
  return (
    <div
      className={styles['actions']}
      tabIndex={-1}
      role="toolbar"
      aria-label={intl.formatMessage(messages.actions)}
      onClick={stopPropagation}
      onDoubleClick={stopPropagation}
      onKeyDown={handleActionsKeyDown}
    >
      {renderNodeActions(nodeId)}
    </div>
  )
}

function TreeItemIndent({ depth }: { depth: number }) {
  const style = useMemo(() => ({ width: depth * INDENT_PER_LEVEL }), [depth])
  return <div className={styles['indent']} style={style} />
}

function useTreeItemFlags(nodeId: string) {
  return useTreeStore(
    useShallow((s) => ({
      isSelected: s.selectedId === nodeId,
      isHovered: s.hoveredId === nodeId,
      isFocused: s.focusedId === nodeId,
      isEditing: s.editingId === nodeId,
      isBeingDragged: s.isDragging && s.draggedId === nodeId,
    })),
  )
}

const rowStyle = (offsetY: number, height: number): CSSProperties => ({
  position: 'absolute',
  top: 0,
  left: 0,
  width: '100%',
  height,
  transform: `translateY(${offsetY}px)`,
})

export const TreeItem = memo(function TreeItem({
  node,
  offsetY,
}: TreeItemProps) {
  const {
    treeId,
    getNodeLabel,
    getNodeIcon,
    getNodeTone,
    itemHeight,
    isNodeDisabled,
  } = useTreeContext()
  const disabled = isNodeDisabled?.(node.id) || undefined
  const { isSelected, isHovered, isFocused, isEditing, isBeingDragged } =
    useTreeItemFlags(node.id)
  useTreeNodeData(node.id)

  const icon = getNodeIcon?.(node.id)
  const handlers = useTreeItemHandlers({ node, isSelected, isEditing })
  const style = useMemo(
    () => rowStyle(offsetY, itemHeight),
    [offsetY, itemHeight],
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
      data-disabled={disabled}
      data-tone={getNodeTone?.(node.id)}
      data-match={node.matchesFilter}
      onClick={handlers.handleClick}
      onDoubleClick={handlers.handleDoubleClick}
      onKeyDown={handlers.handleKeyDown}
      onMouseEnter={handlers.handleMouseEnter}
      onMouseLeave={handlers.handleMouseLeave}
      role="treeitem"
      aria-expanded={node.hasChildren ? node.isExpanded : undefined}
      aria-selected={isSelected}
      aria-disabled={disabled}
      aria-level={node.depth + 1}
      aria-setsize={node.siblingCount}
      aria-posinset={node.index + 1}
      tabIndex={-1}
      draggable={handlers.isDraggable}
      onDragStart={
        handlers.isDraggable ? handlers.onNativeDragStart : undefined
      }
    >
      <TreeItemIndent depth={node.depth} />
      <TreeItemExpander node={node} />
      <TreeItemLeading nodeId={node.id} />
      {icon && <div className={styles['nodeIcon']}>{icon}</div>}
      <TreeItemLabel
        nodeId={node.id}
        label={getNodeLabel(node.id)}
        isEditing={isEditing}
      />
      <TreeItemActions nodeId={node.id} />
    </div>
  )
})
