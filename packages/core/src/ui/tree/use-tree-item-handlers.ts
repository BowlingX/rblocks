'use client'

import {
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  useCallback,
} from 'react'

import { useTimeout } from '#utils/use-timeout.js'

import type { FlatTreeNode } from './use-flat-tree.js'

import { activateTreeNode } from './tree-activation.js'
import { useTreeContext } from './tree-context.js'
import { useTreeActions } from './tree-hooks.js'

const RENAME_CLICK_DELAY = 250

interface UseTreeItemHandlersOptions {
  node: FlatTreeNode
  isSelected: boolean
  isEditing: boolean
}

function useActivateNode({ id, hasChildren }: FlatTreeNode) {
  const { onSelectChange, canSelect } = useTreeContext()
  const { toggleExpanded, setSelectedId, setFocusedId } = useTreeActions()

  return useCallback(() => {
    setFocusedId(id)
    activateTreeNode(
      { id, hasChildren },
      {
        canSelect,
        toggleExpanded,
        setSelectedId,
        onSelectChange,
      },
    )
  }, [
    canSelect,
    hasChildren,
    id,
    onSelectChange,
    setFocusedId,
    setSelectedId,
    toggleExpanded,
  ])
}

function useTreeItemActivation({
  node,
  isSelected,
  isEditing,
}: UseTreeItemHandlersOptions) {
  const { onRename, canRenameById, treeRef } = useTreeContext()
  const { toggleExpanded, setEditingId } = useTreeActions()
  const { schedule: scheduleRename, cancel: cancelPendingRename } = useTimeout()
  const activateNode = useActivateNode(node)

  const handleClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation()
      const renameAllowed =
        Boolean(onRename) && (canRenameById?.(node.id) ?? true)
      if (isSelected && !isEditing && renameAllowed) {
        scheduleRename(() => setEditingId(node.id), RENAME_CLICK_DELAY)
        return
      }
      activateNode()
      treeRef.current?.focus()
    },
    [
      activateNode,
      scheduleRename,
      canRenameById,
      isEditing,
      isSelected,
      node.id,
      onRename,
      setEditingId,
      treeRef,
    ],
  )

  const handleDoubleClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation()
      cancelPendingRename()
      if (node.hasChildren) toggleExpanded(node.id)
      treeRef.current?.focus()
    },
    [cancelPendingRename, node.id, node.hasChildren, toggleExpanded, treeRef],
  )

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
      activateNode()
    },
    [activateNode],
  )

  return { handleClick, handleDoubleClick, handleKeyDown }
}

function useTreeItemPointer(nodeId: string) {
  const { enableDragDrop, readOnly, onHoverChange, handleDragStart } =
    useTreeContext()
  const isDraggable = enableDragDrop && !readOnly

  const onNativeDragStart = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      if (isDraggable) handleDragStart?.(e, nodeId)
    },
    [isDraggable, handleDragStart, nodeId],
  )

  const handleMouseEnter = useCallback(
    () => onHoverChange?.(nodeId),
    [nodeId, onHoverChange],
  )

  const handleMouseLeave = useCallback(
    () => onHoverChange?.(null),
    [onHoverChange],
  )

  return { isDraggable, onNativeDragStart, handleMouseEnter, handleMouseLeave }
}

export function useTreeItemHandlers(options: UseTreeItemHandlersOptions) {
  return {
    ...useTreeItemActivation(options),
    ...useTreeItemPointer(options.node.id),
  }
}
