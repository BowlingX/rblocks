import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { isEqual } from 'es-toolkit'

import {
  acceptNodeDrag,
  classifyDrag,
  DRAG_TYPE_CREATE,
  DRAG_TYPE_MOVE,
  readMoveSourceId,
} from '#ui/dnd-constants'
import { usePortalContainer } from '#ui/theme'
import { useTimeout } from '#utils/use-timeout.js'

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

export interface TreeDndProps<TNode extends TreeNode = TreeNode> {
  /** Callback when drop occurs */
  onDrop?: (event: TreeDropEvent) => void
  /** Callback when a tree-initiated drag starts. Provides the dragged node ID. */
  onDragStartNode?: (nodeId: string) => void
  /** Callback when a tree-initiated drag ends (drop, cancel, or leave). */
  onDragEnd?: () => void
  /** Check if a node can be dragged (defaults to true) */
  canDrag?: (node: TNode) => boolean
  /**
   * Check if a drop operation is allowed. `draggedId` is the id of the node
   * being moved, or `null` for an external create drag.
   */
  canDrop?: (
    targetNode: TNode,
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
  /**
   * Id of the node moved by a drag that started outside the tree (e.g. on a
   * canvas), when the consumer knows it. Lets `canDrop` and the cycle guard
   * treat the drag like an internal move; ignored for tree-initiated drags.
   */
  externalDraggedId?: string | null
}

interface UseTreeDndOptions<
  TNode extends TreeNode = TreeNode,
> extends TreeDndProps<TNode> {
  /** Whether the tree accepts drops at all */
  enabled: boolean
  flatNodes: FlatTreeNode[]
  getNodeById: (id: string) => FlatTreeNode | undefined
  getNodeData: (id: string) => TNode | null
  /** Whether a tree-initiated drag is active (from the store) */
  isDragging: boolean
  setDragging: (isDragging: boolean, draggedId: string | null) => void
  itemHeight: number
  treeRef: React.RefObject<HTMLDivElement | null>
  /** Expand a node (for auto-expand on hover) */
  expand?: (id: string) => void
}

type ResolvedTreeDndOptions<TNode extends TreeNode> = UseTreeDndOptions<TNode> &
  Required<Pick<TreeDndProps<TNode>, 'dragMoveType' | 'acceptDrag'>>
type TreePointer = ReturnType<typeof locatePointer>
type TreeDragSession = ReturnType<typeof useTreeDragSession>
type TreeDropHover = ReturnType<typeof useTreeDropHover>

const AUTO_EXPAND_DELAY = 1500
const NO_DROP_TARGET = {}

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

function toDropEvent(
  dataTransfer: DataTransfer,
  draggedId: string | null,
  moveType: string,
  indicator: DropIndicatorState | null,
  getNodeById: (id: string) => FlatTreeNode | undefined,
): TreeDropEvent | null {
  if (!indicator) return null
  const { targetId, position } = indicator
  const componentType = dataTransfer.getData(DRAG_TYPE_CREATE)
  if (componentType)
    return { kind: 'create', componentType, targetId, position }
  const movedId = readMoveSourceId(dataTransfer, draggedId, moveType)
  if (!movedId || wouldCreateCycle(movedId, targetId, getNodeById)) return null
  return { kind: 'move', draggedId: movedId, targetId, position }
}

/** Expands a collapsed row after the drag has hovered it for a while. */
function useTreeAutoExpand(expand?: (id: string) => void) {
  const { schedule, cancel } = useTimeout()
  const lastHoveredRef = useRef<string | null>(null)

  const scheduleAutoExpand = useCallback(
    (targetNode: FlatTreeNode, draggedId: string | null) => {
      if (lastHoveredRef.current === targetNode.id) return
      cancel()
      lastHoveredRef.current = targetNode.id
      if (
        expand &&
        targetNode.hasChildren &&
        !targetNode.isExpanded &&
        targetNode.id !== draggedId
      ) {
        schedule(() => expand(targetNode.id), AUTO_EXPAND_DELAY)
      }
    },
    [expand, schedule, cancel],
  )

  const resetAutoExpand = useCallback(() => {
    cancel()
    lastHoveredRef.current = null
  }, [cancel])

  return { scheduleAutoExpand, resetAutoExpand }
}

function useTreeDragStart<TNode extends TreeNode>(
  {
    getNodeData,
    setDragging,
    canDrag,
    onDragStartNode,
    getNodeDragData,
    dragMoveType,
  }: ResolvedTreeDndOptions<TNode>,
  draggedIdRef: React.RefObject<string | null>,
) {
  const portalContainer = usePortalContainer()

  return useCallback(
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

      const preview = createDragPreview(
        event.currentTarget,
        portalContainer,
        styles['dragPreview']!,
      )
      event.dataTransfer.setDragImage(preview, 16, 16)
    },
    [
      draggedIdRef,
      setDragging,
      portalContainer,
      canDrag,
      getNodeData,
      onDragStartNode,
      dragMoveType,
      getNodeDragData,
    ],
  )
}

function useTreeDragSession<TNode extends TreeNode>({
  treeRef,
  dragMoveType,
  externalDraggedId = null,
}: ResolvedTreeDndOptions<TNode>) {
  const draggedIdRef = useRef<string | null>(null)
  const isExternalDragRef = useRef(false)
  const isDragActive = useCallback(
    () => draggedIdRef.current !== null || isExternalDragRef.current,
    [],
  )
  const { handleAutoScroll, clearScrollAnimation } = useTreeAutoScroll(
    treeRef,
    isDragActive,
  )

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

  const endDrag = useCallback(() => {
    const wasTreeDrag = draggedIdRef.current !== null
    draggedIdRef.current = null
    isExternalDragRef.current = false
    clearScrollAnimation()
    return wasTreeDrag
  }, [clearScrollAnimation])

  return {
    draggedIdRef,
    readDragSource,
    handleAutoScroll,
    clearScrollAnimation,
    endDrag,
  }
}

function useTreeDropHover<TNode extends TreeNode>({
  flatNodes,
  getNodeById,
  getNodeData,
  itemHeight,
  expand,
  canDrop,
}: UseTreeDndOptions<TNode>) {
  const [dropIndicator, setDropIndicator] = useState<DropIndicatorState | null>(
    null,
  )
  const { scheduleAutoExpand, resetAutoExpand } = useTreeAutoExpand(expand)

  const clearHoverState = useCallback(() => {
    setDropIndicator(null)
    resetAutoExpand()
  }, [resetAutoExpand])

  const hoverPointer = useCallback(
    (pointer: TreePointer, draggedId: string | null) => {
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
      canDrop,
      clearHoverState,
      scheduleAutoExpand,
    ],
  )

  return { dropIndicator, setDropIndicator, clearHoverState, hoverPointer }
}

function useTreeDragOver<TNode extends TreeNode>(
  { treeRef, itemHeight, acceptDrag }: ResolvedTreeDndOptions<TNode>,
  { readDragSource, handleAutoScroll }: TreeDragSession,
  { setDropIndicator, hoverPointer }: TreeDropHover,
) {
  return useCallback(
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
      hoverPointer(pointer, draggedId)
    },
    [
      acceptDrag,
      readDragSource,
      treeRef,
      handleAutoScroll,
      itemHeight,
      setDropIndicator,
      hoverPointer,
    ],
  )
}

function useTreeDragEnd<TNode extends TreeNode>(
  options: ResolvedTreeDndOptions<TNode>,
  { draggedIdRef, endDrag }: TreeDragSession,
  { dropIndicator, clearHoverState }: TreeDropHover,
) {
  const { isDragging, setDragging, onDragEnd, onDrop, getNodeById } = options
  const { acceptDrag, dragMoveType } = options

  const finishDrag = useCallback(() => {
    setDragging(false, null)
    clearHoverState()
    const wasTreeDrag = endDrag()
    if (wasTreeDrag) onDragEnd?.()
  }, [setDragging, clearHoverState, endDrag, onDragEnd])

  useEffect(() => {
    if (!isDragging) return
    const controller = new AbortController()
    window.addEventListener('drop', finishDrag, { signal: controller.signal })
    return () => controller.abort()
  }, [isDragging, finishDrag])

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      if (acceptDrag(event.dataTransfer.types)) {
        event.preventDefault()
        const dropEvent = toDropEvent(
          event.dataTransfer,
          draggedIdRef.current,
          dragMoveType,
          dropIndicator,
          getNodeById,
        )
        if (dropEvent) onDrop?.(dropEvent)
      }
      finishDrag()
    },
    [
      draggedIdRef,
      dropIndicator,
      getNodeById,
      onDrop,
      finishDrag,
      acceptDrag,
      dragMoveType,
    ],
  )

  return { finishDrag, handleDrop }
}

/**
 * Hook for handling native HTML5 drag and drop in the tree.
 * Includes auto-expand on hover and auto-scroll near edges.
 */
export function useTreeDnd<TNode extends TreeNode = TreeNode>(
  options: UseTreeDndOptions<TNode>,
) {
  const resolved = {
    ...options,
    dragMoveType: options.dragMoveType ?? DRAG_TYPE_MOVE,
    acceptDrag: options.acceptDrag ?? acceptNodeDrag,
  }
  const { enabled, treeRef } = options
  const session = useTreeDragSession(resolved)
  const handleDragStart = useTreeDragStart(resolved, session.draggedIdRef)
  const hover = useTreeDropHover(resolved)
  const handleDragOver = useTreeDragOver(resolved, session, hover)
  const { finishDrag, handleDrop } = useTreeDragEnd(resolved, session, hover)
  const { clearHoverState } = hover
  const { clearScrollAnimation } = session

  const handleDragLeave = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      if (treeRef.current?.contains(event.relatedTarget as Node | null)) return
      clearHoverState()
      clearScrollAnimation()
    },
    [treeRef, clearHoverState, clearScrollAnimation],
  )

  const dropTargetProps = useMemo(
    () =>
      enabled
        ? {
            onDragOver: handleDragOver,
            onDragLeave: handleDragLeave,
            onDrop: handleDrop,
            onDragEnd: finishDrag,
          }
        : NO_DROP_TARGET,
    [enabled, handleDragOver, handleDragLeave, handleDrop, finishDrag],
  )

  return {
    dropIndicator: hover.dropIndicator,
    handleDragStart,
    dropTargetProps,
  }
}
