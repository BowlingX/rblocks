'use client'

import {
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useRef,
} from 'react'

import type { FlatTreeNode } from './use-flat-tree.js'

import { useTreeContext } from './tree-context.js'
import { useTreeActions } from './tree-hooks.js'

const RENAME_CLICK_DELAY = 250

interface UseTreeItemHandlersOptions {
  node: FlatTreeNode
  isSelected: boolean
  isEditing: boolean
  onDragEnd?: () => void
}

export function useTreeItemHandlers({
  node,
  isSelected,
  isEditing,
  onDragEnd,
}: UseTreeItemHandlersOptions) {
  const {
    enableDragDrop,
    readOnly,
    onSelectChange,
    canSelect,
    onHoverChange,
    onRename,
    canRenameById,
    handleDragStart,
    treeRef,
  } = useTreeContext()

  const {
    toggleExpanded,
    setSelectedId,
    setHoveredId,
    setFocusedId,
    setEditingId,
  } = useTreeActions()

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
      const renameAllowed =
        Boolean(onRename) && (canRenameById?.(node.id) ?? true)
      if (isSelected && !isEditing && renameAllowed) {
        cancelPendingRename()
        pendingRenameTimerRef.current = setTimeout(() => {
          pendingRenameTimerRef.current = null
          setEditingId(node.id)
        }, RENAME_CLICK_DELAY)
        return
      }
      if (canSelect && !canSelect(node.id)) {
        setFocusedId(node.id)
        if (node.hasChildren) toggleExpanded(node.id)
        treeRef.current?.focus()
        return
      }
      setSelectedId(node.id)
      setFocusedId(node.id)
      onSelectChange?.(node.id)
      treeRef.current?.focus()
    },
    [
      cancelPendingRename,
      canRenameById,
      canSelect,
      isEditing,
      isSelected,
      node.id,
      node.hasChildren,
      onRename,
      onSelectChange,
      setEditingId,
      setFocusedId,
      setSelectedId,
      toggleExpanded,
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
      treeRef.current?.focus()
    },
    [cancelPendingRename, node.id, node.hasChildren, toggleExpanded, treeRef],
  )

  const handleExpandClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation()
      toggleExpanded(node.id)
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

  const isDraggable = enableDragDrop && !readOnly

  return {
    isDraggable,
    handleClick,
    handleDoubleClick,
    handleExpandClick,
    handleKeyDown,
    onNativeDragStart,
    onNativeDragEnd,
    handleMouseEnter,
    handleMouseLeave,
    stopPropagation,
    handleLeadingPointerDown,
    handleLeadingClick,
    handleRenameCommit,
    handleRenameCancel,
  }
}
