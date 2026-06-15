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

import styles from './styles.module.css'

export interface DropIndicatorState {
  /** Target node ID */
  targetId: string
  /** Drop position */
  position: DropPosition
  /** Y offset for the indicator (absolute position) */
  y: number
  /** Indentation level for the indicator */
  depth: number
}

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
}

const DROP_THRESHOLD = 0.25 // 25% from top/bottom for before/after
const AUTO_EXPAND_DELAY = 1500 // 1.5 seconds to auto-expand
const SCROLL_EDGE_THRESHOLD = 50 // Pixels from edge to start scrolling
const MAX_SCROLL_SPEED = 15 // Max scroll speed in pixels per frame
const INDENT_PER_LEVEL = 16 // Must match tree-item.tsx

/**
 * Calculate drop position based on cursor position within item bounds.
 * Top 25% = before, Bottom 25% = after, Middle 50% = inside (if has children capability)
 */
function calculateDropPosition(
  offsetY: number,
  itemHeight: number,
  canDropInside: boolean,
): DropPosition {
  const relativeY = offsetY / itemHeight

  if (relativeY < DROP_THRESHOLD) {
    return 'before'
  }

  if (relativeY > 1 - DROP_THRESHOLD) {
    return 'after'
  }

  // Middle zone - drop inside if allowed, otherwise after
  return canDropInside ? 'inside' : 'after'
}

/**
 * Check if dropping dragged node onto target would create a cycle.
 */
function wouldCreateCycle(
  draggedId: string,
  targetId: string,
  getNodeById: (id: string) => FlatTreeNode | undefined,
) {
  // Can't drop onto self
  if (draggedId === targetId) return true

  let current = getNodeById(targetId)
  while (current?.parentId) {
    if (current.parentId === draggedId) return true
    current = getNodeById(current.parentId)
  }

  return false
}

/**
 * Find the index of the last visible descendant of a node in the flat list.
 * Used for positioning the drop indicator when dropping "after" an expanded ancestor.
 */
function findLastDescendantIndex(
  flatNodes: FlatTreeNode[],
  ancestorIndex: number,
  ancestorDepth: number,
) {
  let lastIndex = ancestorIndex
  for (let i = ancestorIndex + 1; i < flatNodes.length; i++) {
    if ((flatNodes[i]?.depth ?? 0) > ancestorDepth) {
      lastIndex = i
    } else {
      // Found a node at same or shallower depth, stop
      break
    }
  }
  return lastIndex
}

/**
 * Walk up the tree to find an ancestor at the specified depth.
 */
function findAncestorAtDepth(
  node: FlatTreeNode,
  targetDepth: number,
  getNodeById: (id: string) => FlatTreeNode | undefined,
) {
  let current: FlatTreeNode | undefined = node
  while (current && current.depth > targetDepth) {
    if (current.parentId) {
      current = getNodeById(current.parentId)
    } else {
      return null
    }
  }
  return current && current.depth === targetDepth ? current : null
}

/**
 * Hook for handling native HTML5 drag and drop in the tree.
 * Uses native drag and drop API for better performance.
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
  } = options

  const [dropIndicator, setDropIndicator] = useState<DropIndicatorState | null>(
    null,
  )
  const draggedIdRef = useRef<string | null>(null)
  const isExternalDragRef = useRef(false)
  const autoExpandTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastHoveredNodeRef = useRef<string | null>(null)
  const scrollAnimationRef = useRef<number | null>(null)

  const clearAutoExpandTimer = useCallback(() => {
    if (autoExpandTimerRef.current) {
      clearTimeout(autoExpandTimerRef.current)
      autoExpandTimerRef.current = null
    }
  }, [])

  const clearScrollAnimation = useCallback(() => {
    if (scrollAnimationRef.current) {
      cancelAnimationFrame(scrollAnimationRef.current)
      scrollAnimationRef.current = null
    }
  }, [])

  const resetDragState = useCallback(() => {
    setDragging(false, null)
    setDropIndicator(null)
    draggedIdRef.current = null
    isExternalDragRef.current = false
    lastHoveredNodeRef.current = null
  }, [setDragging])

  useEffect(() => {
    return () => {
      clearAutoExpandTimer()
      clearScrollAnimation()
    }
  }, [clearAutoExpandTimer, clearScrollAnimation])

  /**
   * Handle auto-scroll when near container edges
   */
  const handleAutoScroll = useCallback(
    (clientY: number) => {
      if (!treeRef.current) return

      const container = treeRef.current
      const rect = container.getBoundingClientRect()

      const distanceFromTop = clientY - rect.top
      const distanceFromBottom = rect.bottom - clientY

      let scrollSpeed = 0

      if (distanceFromTop < SCROLL_EDGE_THRESHOLD) {
        // Scroll up - speed increases as you get closer to edge
        const intensity = 1 - distanceFromTop / SCROLL_EDGE_THRESHOLD
        scrollSpeed = -MAX_SCROLL_SPEED * intensity * intensity
      } else if (distanceFromBottom < SCROLL_EDGE_THRESHOLD) {
        // Scroll down - speed increases as you get closer to edge
        const intensity = 1 - distanceFromBottom / SCROLL_EDGE_THRESHOLD
        scrollSpeed = MAX_SCROLL_SPEED * intensity * intensity
      }

      if (scrollSpeed === 0) {
        clearScrollAnimation()
        return
      }

      const scroll = () => {
        if (!treeRef.current) return

        const currentScroll = treeRef.current.scrollTop
        const maxScroll =
          treeRef.current.scrollHeight - treeRef.current.clientHeight

        treeRef.current.scrollTop = Math.max(
          0,
          Math.min(maxScroll, currentScroll + scrollSpeed),
        )

        // Continue animation if still dragging
        if (draggedIdRef.current || isExternalDragRef.current) {
          scrollAnimationRef.current = requestAnimationFrame(scroll)
        }
      }

      if (!scrollAnimationRef.current) {
        scrollAnimationRef.current = requestAnimationFrame(scroll)
      }
    },
    [treeRef, clearScrollAnimation],
  )

  /**
   * Handle drag start on a tree item
   */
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

      // Create a clean drag preview by cloning the element and removing state attributes
      const element = event.currentTarget
      if (element) {
        const clone = element.cloneNode(true) as HTMLElement

        delete clone.dataset['selected']
        delete clone.dataset['focused']
        delete clone.dataset['dragging']
        delete clone.dataset['dropTarget']

        // Add drag preview styling (static styles defined in CSS)
        clone.classList.add(styles['dragPreview']!)
        clone.style.width = `${element.offsetWidth}px`

        // Append to portal container for themed styling, fallback to body
        const mountTarget = portalContainer || document.body
        mountTarget.append(clone)
        event.dataTransfer.setDragImage(clone, 16, 16)

        requestAnimationFrame(() => {
          clone.remove()
        })
      }
    },
    [
      setDragging,
      portalContainer,
      canDrag,
      getNodeData,
      onDragStartNode,
      dragMoveType,
    ],
  )

  /**
   * Handle drag over the tree container
   */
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

      if (source === 'none') {
        setDropIndicator(null)
        return
      }

      if (!treeRef.current) {
        setDropIndicator(null)
        return
      }

      if (source === 'create') {
        event.dataTransfer.dropEffect = 'copy'
      }

      handleAutoScroll(event.clientY)

      const containerRect = treeRef.current.getBoundingClientRect()
      const scrollTop = treeRef.current.scrollTop
      const clientY = event.clientY
      const relativeY = clientY - containerRect.top + scrollTop

      const targetIndex = Math.floor(relativeY / itemHeight)
      if (targetIndex < 0 || targetIndex >= flatNodes.length) {
        setDropIndicator(null)
        clearAutoExpandTimer()
        lastHoveredNodeRef.current = null
        return
      }

      const targetNode = flatNodes[targetIndex]
      if (!targetNode) {
        setDropIndicator(null)
        clearAutoExpandTimer()
        lastHoveredNodeRef.current = null
        return
      }

      // Prevent dropping onto self or into descendants (skip for external creates)
      if (
        draggedId &&
        wouldCreateCycle(draggedId, targetNode.id, getNodeById)
      ) {
        setDropIndicator(null)
        clearAutoExpandTimer()
        lastHoveredNodeRef.current = null
        return
      }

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
        // Clear timer if not on an expandable node
      } else if (lastHoveredNodeRef.current !== targetNode.id) {
        clearAutoExpandTimer()
        lastHoveredNodeRef.current = targetNode.id
      }

      const offsetY = relativeY - targetIndex * itemHeight

      // This allows dropping "after" an ancestor by positioning cursor at that ancestor's indent level
      const relativeX = event.clientX - containerRect.left
      const cursorDepth = Math.max(0, Math.floor(relativeX / INDENT_PER_LEVEL))

      // Check if cursor X indicates we should target an ancestor instead
      if (cursorDepth < targetNode.depth && targetNode.parentId) {
        const ancestor = findAncestorAtDepth(
          targetNode,
          cursorDepth,
          getNodeById,
        )

        if (
          ancestor &&
          (!draggedId || !wouldCreateCycle(draggedId, ancestor.id, getNodeById))
        ) {
          if (canDrop) {
            const ancestorData = getNodeData(ancestor.id)
            if (!ancestorData || !canDrop(ancestorData, 'after', draggedId)) {
              setDropIndicator(null)
              return
            }
          }

          // Find where to position the indicator (after all visible descendants)
          const ancestorIndex = flatNodes.findIndex((n) => n.id === ancestor.id)
          const lastDescendantIndex = findLastDescendantIndex(
            flatNodes,
            ancestorIndex,
            ancestor.depth,
          )

          setDropIndicator({
            targetId: ancestor.id,
            position: 'after',
            y: (lastDescendantIndex + 1) * itemHeight,
            depth: ancestor.depth,
          })
          return
        }
      }

      const targetNodeData = canDrop ? getNodeData(targetNode.id) : null

      const thisCanDropInside =
        targetNodeData && canDrop?.(targetNodeData, 'inside', draggedId)

      const position = calculateDropPosition(
        offsetY,
        itemHeight,
        canDrop ? Boolean(thisCanDropInside) : targetNode.hasChildren,
      )

      if (
        canDrop &&
        (!targetNodeData || !canDrop(targetNodeData, position, draggedId))
      ) {
        setDropIndicator(null)
        return
      }

      let indicatorY = targetIndex * itemHeight
      if (position === 'after') {
        indicatorY += itemHeight
      }

      setDropIndicator({
        targetId: targetNode.id,
        position,
        y: indicatorY,
        depth: position === 'inside' ? targetNode.depth + 1 : targetNode.depth,
      })
    },
    [
      flatNodes,
      getNodeById,
      getNodeData,
      itemHeight,
      treeRef,
      expand,
      handleAutoScroll,
      clearAutoExpandTimer,
      canDrop,
      acceptDrag,
      dragMoveType,
    ],
  )

  /**
   * Handle drag leave from tree container
   */
  const handleDragLeave = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      // Only clear indicator if leaving the tree container entirely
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

  /**
   * Handle drop on tree
   */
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

  /**
   * Handle drag end (cleanup)
   */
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
