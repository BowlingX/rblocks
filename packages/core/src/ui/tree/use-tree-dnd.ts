import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { isEqual } from 'es-toolkit'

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
  locatePointer,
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
  /** Whether a tree-initiated drag is active (from the store) */
  isDragging: boolean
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
  /** Id of the node moved by a drag that started outside the tree, if known. */
  externalDraggedId?: string | null
}

const AUTO_EXPAND_DELAY = 1500

function writeDragData(
  dataTransfer: DataTransfer,
  nodeId: string,
  moveType: string,
  extra: Record<string, string>,
) {
  dataTransfer.setData('text/plain', nodeId)
  dataTransfer.setData(moveType, nodeId)
  const entries = Object.entries(extra)
  dataTransfer.effectAllowed = entries.length > 0 ? 'copyMove' : 'move'
  for (const [type, value] of entries) {
    dataTransfer.setData(type, value)
  }
}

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
    isDragging,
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
    externalDraggedId = null,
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

  const finishDrag = useCallback(() => {
    const wasTreeDrag = draggedIdRef.current !== null
    setDragging(false, null)
    setDropIndicator(null)
    draggedIdRef.current = null
    isExternalDragRef.current = false
    lastHoveredNodeRef.current = null
    clearAutoExpandTimer()
    clearScrollAnimation()
    if (wasTreeDrag) onDragEnd?.()
  }, [setDragging, clearAutoExpandTimer, clearScrollAnimation, onDragEnd])

  useEffect(() => clearAutoExpandTimer, [clearAutoExpandTimer])

  useEffect(() => {
    if (!isDragging) return
    window.addEventListener('drop', finishDrag)
    return () => window.removeEventListener('drop', finishDrag)
  }, [isDragging, finishDrag])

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
      const node = getNodeData(nodeId)
      if (canDrag && (!node || !canDrag(node))) {
        event.preventDefault()
        return
      }

      draggedIdRef.current = nodeId
      setDragging(true, nodeId)
      onDragStartNode?.(nodeId)

      writeDragData(
        event.dataTransfer,
        nodeId,
        dragMoveType,
        node && getNodeDragData ? getNodeDragData(node) : {},
      )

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

  const readDragSource = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      const source = classifyDrag(
        event.dataTransfer.types,
        draggedIdRef.current !== null,
        dragMoveType,
      )
      isExternalDragRef.current =
        source === 'create' || source === 'externalMove'
      event.dataTransfer.dropEffect = source === 'create' ? 'copy' : 'move'
      const draggedId =
        draggedIdRef.current ??
        (source === 'externalMove' ? externalDraggedId : null)
      return { source, draggedId }
    },
    [dragMoveType, externalDraggedId],
  )

  const handleDragOver = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      if (!acceptDrag(event.dataTransfer.types)) {
        setDropIndicator(null)
        return
      }

      event.preventDefault()
      const { source, draggedId } = readDragSource(event)

      if (source === 'none' || !treeRef.current) {
        setDropIndicator(null)
        return
      }

      handleAutoScroll(event.clientY)

      const pointer = locatePointer(
        treeRef.current,
        event.clientX,
        event.clientY,
        itemHeight,
      )
      const targetNode = flatNodes[pointer.targetIndex]

      if (
        !targetNode ||
        (draggedId && wouldCreateCycle(draggedId, targetNode.id, getNodeById))
      ) {
        clearHoverState()
        return
      }

      scheduleAutoExpand(targetNode, draggedId)

      const next = resolveDropIndicator({
        flatNodes,
        targetNode,
        ...pointer,
        draggedId,
        itemHeight,
        getNodeById,
        getNodeData,
        canDrop,
      })
      setDropIndicator((prev) => (isEqual(prev, next) ? prev : next))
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
      readDragSource,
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
        finishDrag()
        return
      }

      event.preventDefault()

      const draggedId = draggedIdRef.current
      const componentType = event.dataTransfer.getData(DRAG_TYPE_CREATE)
      const effectiveDraggedId = componentType
        ? null
        : readMoveSourceId(event.dataTransfer, draggedId, dragMoveType)

      if (!dropIndicator || (!effectiveDraggedId && !componentType)) {
        finishDrag()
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
          finishDrag()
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

      finishDrag()
    },
    [dropIndicator, getNodeById, onDrop, finishDrag, acceptDrag, dragMoveType],
  )

  return {
    dropIndicator,
    handleDragStart,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleDragEnd: finishDrag,
  }
}
