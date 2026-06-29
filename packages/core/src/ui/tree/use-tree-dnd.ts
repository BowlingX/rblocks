import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

import {
  acceptNodeDrag,
  classifyDrag,
  DRAG_TYPE_CREATE,
  DRAG_TYPE_MOVE,
  readMoveSourceId,
} from '#ui/dnd-constants'

import type { DropPosition, TreeDropEvent } from './tree-context.js'
import type { TreeNode } from './tree-data-source.js'
import type { FlatTreeNode } from './use-flat-tree.js'

import { createDragPreview } from './create-drag-preview.js'
import styles from './styles.module.css'
import {
  type DropIndicatorState,
  INDENT_PER_LEVEL,
  resolveDropIndicator,
  wouldCreateCycle,
} from './tree-dnd-geometry.js'
import { useTreeAutoScroll } from './use-tree-auto-scroll.js'

export type { DropIndicatorState }

interface UseTreeDndOptions<TNode extends TreeNode = TreeNode> {
  /** All flat tree nodes */
  flatNodes: FlatTreeNode[]
  /** Callback when drop occurs */
  onDrop?: (event: TreeDropEvent) => void
  /** Callback when a tree-initiated drag starts. */
  onDragStartNode?: (nodeId: string) => void
  /** Callback when a tree-initiated drag ends. */
  onDragEnd?: () => void
  /** Get node by ID */
  getNodeById: (id: string) => FlatTreeNode | undefined
  /** Get node data by ID */
  getNodeData: (id: string) => TNode | null
  /** Get node index */
  getNodeIndex: (id: string) => number
  /** Set dragging state in store */
  setDragging: (isDragging: boolean, draggedId: string | null) => void
  /** Item height for position calculation */
  itemHeight: number
  /** Reference to the tree container element */
  treeRef: React.RefObject<HTMLDivElement | null>
  /** Expand a node (for auto-expand on hover) */
  expand?: (id: string) => void
  /** Portal container for themed drag preview */
  portalContainer: HTMLElement | null
  /** Check if a node can be dragged (defaults to true) */
  canDrag?: (node: TNode) => boolean
  /**
   * Check if a drop operation is allowed. `draggedId` is the id of the node
   * being moved, or `null` for an external create drag.
   */
  canDrop?: (
    target: TNode,
    position: DropPosition,
    draggedId: string | null,
  ) => boolean
  /** MIME type written to `dataTransfer` on drag start (defaults to a node move). */
  dragMoveType?: string
  /**
   * Decide whether an incoming drag is acceptable from its `dataTransfer.types`.
   * Defaults to accepting node moves and component creates.
   */
  acceptDrag?: (types: readonly string[]) => boolean
  /** Extra `dataTransfer` entries to write on drag start, keyed by MIME type. */
  getNodeDragData?: (node: TNode) => Record<string, string>
}

const AUTO_EXPAND_DELAY = 1500

/**
 * Hook for handling native HTML5 drag and drop in the tree.
 * Includes auto-expand on hover and auto-scroll near edges.
 */
export function useTreeDnd<TNode extends TreeNode = TreeNode>(
  options: UseTreeDndOptions<TNode>,
) {
  const {
    flatNodes,
    onDrop,
    onDragStartNode,
    onDragEnd,
    getNodeById,
    getNodeData,
    setDragging,
    itemHeight,
    treeRef,
    expand,
    portalContainer,
    canDrag,
    canDrop,
    dragMoveType = DRAG_TYPE_MOVE,
    acceptDrag = acceptNodeDrag,
    getNodeDragData,
  } = options

  const [dropIndicator, setDropIndicator] = useState<DropIndicatorState | null>(
    null,
  )
  const draggedIdRef = useRef<string | null>(null)
  const isExternalDragRef = useRef(false)
  const autoExpandTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastHoveredNodeRef = useRef<string | null>(null)

  const isDragActive = useCallback(
    () => draggedIdRef.current !== null || isExternalDragRef.current,
    [],
  )
  const { handleAutoScroll, clearScrollAnimation } = useTreeAutoScroll(
    treeRef,
    isDragActive,
  )

  const clearAutoExpandTimer = useCallback(() => {
    if (autoExpandTimerRef.current) {
      clearTimeout(autoExpandTimerRef.current)
      autoExpandTimerRef.current = null
    }
  }, [])

  const resetDragState = useCallback(() => {
    setDragging(false, null)
    setDropIndicator(null)
    draggedIdRef.current = null
    isExternalDragRef.current = false
    lastHoveredNodeRef.current = null
  }, [setDragging])

  useEffect(() => clearAutoExpandTimer, [clearAutoExpandTimer])

  const scheduleAutoExpand = useCallback(
    (targetNode: FlatTreeNode, draggedId: string | null) => {
      if (
        expand &&
        targetNode.hasChildren &&
        !targetNode.isExpanded &&
        (!draggedId || targetNode.id !== draggedId)
      ) {
        if (lastHoveredNodeRef.current !== targetNode.id) {
          clearAutoExpandTimer()
          lastHoveredNodeRef.current = targetNode.id
          autoExpandTimerRef.current = setTimeout(() => {
            expand(targetNode.id)
          }, AUTO_EXPAND_DELAY)
        }
      } else if (lastHoveredNodeRef.current !== targetNode.id) {
        clearAutoExpandTimer()
        lastHoveredNodeRef.current = targetNode.id
      }
    },
    [expand, clearAutoExpandTimer],
  )

  const handleDragStart = useCallback(
    (event: React.DragEvent<HTMLDivElement>, nodeId: string) => {
      if (canDrag) {
        const node = getNodeData(nodeId)
        if (!node || !canDrag(node)) {
          event.preventDefault()
          return
        }
      }

      draggedIdRef.current = nodeId
      setDragging(true, nodeId)
      onDragStartNode?.(nodeId)

      event.dataTransfer.setData('text/plain', nodeId)
      event.dataTransfer.setData(dragMoveType, nodeId)
      event.dataTransfer.effectAllowed = 'move'

      if (getNodeDragData) {
        const node = getNodeData(nodeId)
        const entries = Object.entries(node ? getNodeDragData(node) : {})
        if (entries.length > 0) {
          event.dataTransfer.effectAllowed = 'copyMove'
          for (const [type, value] of entries) {
            event.dataTransfer.setData(type, value)
          }
        }
      }

      const element = event.currentTarget
      if (element) {
        const preview = createDragPreview(
          element,
          portalContainer,
          styles['dragPreview']!,
        )
        event.dataTransfer.setDragImage(preview, 16, 16)
      }
    },
    [
      setDragging,
      portalContainer,
      canDrag,
      getNodeData,
      onDragStartNode,
      dragMoveType,
      getNodeDragData,
    ],
  )

  const clearHoverState = useCallback(() => {
    setDropIndicator(null)
    clearAutoExpandTimer()
    lastHoveredNodeRef.current = null
  }, [clearAutoExpandTimer])

  const handleDragOver = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      if (!acceptDrag(event.dataTransfer.types)) {
        setDropIndicator(null)
        return
      }

      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'

      const draggedId = draggedIdRef.current
      const source = classifyDrag(
        event.dataTransfer.types,
        draggedId !== null,
        dragMoveType,
      )
      isExternalDragRef.current =
        source === 'create' || source === 'externalMove'

      if (source === 'none' || !treeRef.current) {
        setDropIndicator(null)
        return
      }

      if (source === 'create') {
        event.dataTransfer.dropEffect = 'copy'
      }

      handleAutoScroll(event.clientY)

      const containerRect = treeRef.current.getBoundingClientRect()
      const relativeY =
        event.clientY - containerRect.top + treeRef.current.scrollTop
      const targetIndex = Math.floor(relativeY / itemHeight)
      const targetNode =
        targetIndex >= 0 && targetIndex < flatNodes.length
          ? flatNodes[targetIndex]
          : undefined

      if (!targetNode) {
        clearHoverState()
        return
      }

      if (
        draggedId &&
        wouldCreateCycle(draggedId, targetNode.id, getNodeById)
      ) {
        clearHoverState()
        return
      }

      scheduleAutoExpand(targetNode, draggedId)

      const offsetY = relativeY - targetIndex * itemHeight
      const cursorDepth = Math.max(
        0,
        Math.floor((event.clientX - containerRect.left) / INDENT_PER_LEVEL),
      )

      setDropIndicator(
        resolveDropIndicator({
          flatNodes,
          targetNode,
          targetIndex,
          offsetY,
          cursorDepth,
          draggedId,
          itemHeight,
          getNodeById,
          getNodeData,
          canDrop,
        }),
      )
    },
    [
      flatNodes,
      getNodeById,
      getNodeData,
      itemHeight,
      treeRef,
      handleAutoScroll,
      clearHoverState,
      scheduleAutoExpand,
      canDrop,
      acceptDrag,
      dragMoveType,
    ],
  )

  const handleDragLeave = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      const relatedTarget = event.relatedTarget as Node | null
      if (!treeRef.current?.contains(relatedTarget)) {
        setDropIndicator(null)
        clearAutoExpandTimer()
        clearScrollAnimation()
        lastHoveredNodeRef.current = null
      }
    },
    [treeRef, clearAutoExpandTimer, clearScrollAnimation],
  )

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      if (!acceptDrag(event.dataTransfer.types)) {
        resetDragState()
        return
      }

      event.preventDefault()
      clearAutoExpandTimer()
      clearScrollAnimation()

      const draggedId = draggedIdRef.current
      const componentType = event.dataTransfer.getData(DRAG_TYPE_CREATE)
      const effectiveDraggedId = componentType
        ? null
        : readMoveSourceId(event.dataTransfer, draggedId, dragMoveType)

      if (!dropIndicator || (!effectiveDraggedId && !componentType)) {
        resetDragState()
        return
      }

      if (effectiveDraggedId) {
        if (
          wouldCreateCycle(
            effectiveDraggedId,
            dropIndicator.targetId,
            getNodeById,
          )
        ) {
          resetDragState()
          return
        }

        onDrop?.({
          kind: 'move',
          draggedId: effectiveDraggedId,
          targetId: dropIndicator.targetId,
          position: dropIndicator.position,
        })
      } else if (componentType) {
        onDrop?.({
          kind: 'create',
          componentType,
          targetId: dropIndicator.targetId,
          position: dropIndicator.position,
        })
      }

      resetDragState()
    },
    [
      dropIndicator,
      getNodeById,
      onDrop,
      resetDragState,
      clearAutoExpandTimer,
      clearScrollAnimation,
      acceptDrag,
      dragMoveType,
    ],
  )

  const handleDragEnd = useCallback(() => {
    resetDragState()
    clearAutoExpandTimer()
    clearScrollAnimation()
    onDragEnd?.()
  }, [resetDragState, clearAutoExpandTimer, clearScrollAnimation, onDragEnd])

  return {
    dropIndicator,
    handleDragStart,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleDragEnd,
    isDragging: draggedIdRef.current !== null,
    draggedId: draggedIdRef.current,
  }
}
