import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { DRAG_TYPE_CREATE, DRAG_TYPE_MOVE } from '#ui/dnd-constants'
import styles from './styles.module.css'
import type { DropPosition, TreeDropEvent } from './tree-context'
import type { TreeNode } from './tree-data-source'
import type { FlatTreeNode } from './use-flat-tree'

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
  /** Check if a drop operation is allowed */
  canDrop?: (target: TNode, position: DropPosition) => boolean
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

  // Check if target is a descendant of dragged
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
    getNodeById,
    getNodeData,
    setDragging,
    itemHeight,
    treeRef,
    expand,
    portalContainer,
    canDrag,
    canDrop,
  } = options

  const [dropIndicator, setDropIndicator] = useState<DropIndicatorState | null>(
    null,
  )
  const draggedIdRef = useRef<string | null>(null)
  const isExternalDragRef = useRef(false)
  const autoExpandTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastHoveredNodeRef = useRef<string | null>(null)
  const scrollAnimationRef = useRef<number | null>(null)

  // Clear auto-expand timer
  const clearAutoExpandTimer = useCallback(() => {
    if (autoExpandTimerRef.current) {
      clearTimeout(autoExpandTimerRef.current)
      autoExpandTimerRef.current = null
    }
  }, [])

  // Clear scroll animation
  const clearScrollAnimation = useCallback(() => {
    if (scrollAnimationRef.current) {
      cancelAnimationFrame(scrollAnimationRef.current)
      scrollAnimationRef.current = null
    }
  }, [])

  // Cleanup on unmount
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

      // Calculate distance from edges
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

      if (scrollSpeed !== 0) {
        const scroll = () => {
          if (!treeRef.current) return

          const currentScroll = treeRef.current.scrollTop
          const maxScroll =
            treeRef.current.scrollHeight - treeRef.current.clientHeight

          // Apply scroll
          treeRef.current.scrollTop = Math.max(
            0,
            Math.min(maxScroll, currentScroll + scrollSpeed),
          )

          // Continue animation if still dragging
          if (draggedIdRef.current || isExternalDragRef.current) {
            scrollAnimationRef.current = requestAnimationFrame(scroll)
          }
        }

        // Start or continue scroll animation
        if (!scrollAnimationRef.current) {
          scrollAnimationRef.current = requestAnimationFrame(scroll)
        }
      } else {
        clearScrollAnimation()
      }
    },
    [treeRef, clearScrollAnimation],
  )

  /**
   * Handle drag start on a tree item
   */
  const handleDragStart = useCallback(
    (event: React.DragEvent<HTMLDivElement>, nodeId: string) => {
      // Check if node can be dragged
      if (canDrag) {
        const node = getNodeData(nodeId)
        if (!node || !canDrag(node)) {
          event.preventDefault()
          return
        }
      }

      draggedIdRef.current = nodeId
      setDragging(true, nodeId)

      // Set drag data
      event.dataTransfer.setData('text/plain', nodeId)
      event.dataTransfer.setData(DRAG_TYPE_MOVE, nodeId)
      event.dataTransfer.effectAllowed = 'move'

      // Create a clean drag preview by cloning the element and removing state attributes
      const element = event.currentTarget
      if (element) {
        const clone = element.cloneNode(true) as HTMLElement

        // Remove state-related data attributes for consistent preview
        clone.removeAttribute('data-selected')
        clone.removeAttribute('data-focused')
        clone.removeAttribute('data-dragging')
        clone.removeAttribute('data-drop-target')

        // Add drag preview styling (static styles defined in CSS)
        clone.classList.add(styles['dragPreview']!)
        clone.style.width = `${element.offsetWidth}px`

        // Append to portal container for themed styling, fallback to body
        const mountTarget = portalContainer || document.body
        mountTarget.appendChild(clone)
        event.dataTransfer.setDragImage(clone, 16, 16)

        // Clean up the clone after a short delay
        requestAnimationFrame(() => {
          mountTarget.removeChild(clone)
        })
      }
    },
    [setDragging, portalContainer, canDrag, getNodeData],
  )

  /**
   * Handle drag over the tree container
   */
  const handleDragOver = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      // Prevent default to allow drop
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'

      const draggedId = draggedIdRef.current
      const isExternalCreate =
        !draggedId && event.dataTransfer.types.includes(DRAG_TYPE_CREATE)
      isExternalDragRef.current = isExternalCreate

      if (!draggedId && !isExternalCreate) {
        setDropIndicator(null)
        return
      }

      if (!treeRef.current) {
        setDropIndicator(null)
        return
      }

      if (isExternalCreate) {
        event.dataTransfer.dropEffect = 'copy'
      }

      // Handle auto-scroll
      handleAutoScroll(event.clientY)

      // Get cursor position relative to tree container
      const containerRect = treeRef.current.getBoundingClientRect()
      const scrollTop = treeRef.current.scrollTop
      const clientY = event.clientY
      const relativeY = clientY - containerRect.top + scrollTop

      // Find target node based on Y position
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

      // Handle auto-expand for collapsed nodes with children
      if (
        expand &&
        targetNode.hasChildren &&
        !targetNode.isExpanded &&
        (!draggedId || targetNode.id !== draggedId)
      ) {
        // Start auto-expand timer if hovering over a new node
        if (lastHoveredNodeRef.current !== targetNode.id) {
          clearAutoExpandTimer()
          lastHoveredNodeRef.current = targetNode.id

          autoExpandTimerRef.current = setTimeout(() => {
            expand(targetNode.id)
          }, AUTO_EXPAND_DELAY)
        }
      } else {
        // Clear timer if not on an expandable node
        if (lastHoveredNodeRef.current !== targetNode.id) {
          clearAutoExpandTimer()
          lastHoveredNodeRef.current = targetNode.id
        }
      }

      // Calculate offset within the item
      const offsetY = relativeY - targetIndex * itemHeight

      // Get cursor X position for indent-level based "escape hatch"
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
          // Validate drop if canDrop is provided
          if (canDrop) {
            const ancestorData = getNodeData(ancestor.id)
            if (!ancestorData || !canDrop(ancestorData, 'after')) {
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
        targetNodeData && canDrop?.(targetNodeData, 'inside')

      // Calculate position based on cursor location
      // For "inside", we need to check if it's allowed via canDrop

      const position = calculateDropPosition(
        offsetY,
        itemHeight,
        // TODO: Decide if we want to have `hasChildren` as fallback or something else
        canDrop ? Boolean(thisCanDropInside) : targetNode.hasChildren,
      )

      if (canDrop) {
        if (!targetNodeData || !canDrop(targetNodeData, position)) {
          setDropIndicator(null)
          return
        }
      }

      // Calculate indicator Y position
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
      event.preventDefault()
      clearAutoExpandTimer()
      clearScrollAnimation()

      const draggedId = draggedIdRef.current
      const componentType = event.dataTransfer.getData(DRAG_TYPE_CREATE)

      if (!dropIndicator || (!draggedId && !componentType)) {
        setDragging(false, null)
        setDropIndicator(null)
        draggedIdRef.current = null
        isExternalDragRef.current = false
        lastHoveredNodeRef.current = null
        return
      }

      if (draggedId) {
        // Prevent invalid drops
        if (wouldCreateCycle(draggedId, dropIndicator.targetId, getNodeById)) {
          setDragging(false, null)
          setDropIndicator(null)
          draggedIdRef.current = null
          isExternalDragRef.current = false
          lastHoveredNodeRef.current = null
          return
        }

        onDrop?.({
          kind: 'move',
          draggedId,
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

      setDragging(false, null)
      setDropIndicator(null)
      draggedIdRef.current = null
      isExternalDragRef.current = false
      lastHoveredNodeRef.current = null
    },
    [
      dropIndicator,
      getNodeById,
      onDrop,
      setDragging,
      clearAutoExpandTimer,
      clearScrollAnimation,
    ],
  )

  /**
   * Handle drag end (cleanup)
   */
  const handleDragEnd = useCallback(() => {
    setDragging(false, null)
    setDropIndicator(null)
    draggedIdRef.current = null
    isExternalDragRef.current = false
    lastHoveredNodeRef.current = null
    clearAutoExpandTimer()
    clearScrollAnimation()
  }, [setDragging, clearAutoExpandTimer, clearScrollAnimation])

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
