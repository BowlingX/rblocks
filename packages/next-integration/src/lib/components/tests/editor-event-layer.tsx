'use client'

import React, { useCallback, useEffect, type RefObject } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { InfiniteCanvasRef } from '@/lib/components/ui/canvas/infinite-canvas'
import { useEditorStore } from './editor-store'
import {
  getElementAtPoint,
  getScale,
  getDropInfo,
  createDragPreview,
  calculateScreenRect,
} from './editor-utils'

// =============================================================================
// EDITOR EVENT LAYER (handles pointer events and drag/drop)
// =============================================================================

interface EditorEventLayerProps {
  canvasRef: RefObject<InfiniteCanvasRef | null>
}

export function EditorEventLayer({ canvasRef }: EditorEventLayerProps) {
  // Select all state in one selector with shallow comparison
  const {
    transformedElementRef,
    iframes,
    isCanvasTransforming,
    isDragging,
    draggedNodeId,
    draggedIframeId,
    hoveredNodeId,
    hoveredElement,
    selectedNodeId,
  } = useEditorStore(
    useShallow((s) => ({
      transformedElementRef: s.transformedElementRef,
      iframes: s.iframes,
      isCanvasTransforming: s.isCanvasTransforming,
      isDragging: s.isDragging,
      draggedNodeId: s.draggedNodeId,
      draggedIframeId: s.draggedIframeId,
      hoveredNodeId: s.hoveredNodeId,
      hoveredElement: s.hoveredElement,
      selectedNodeId: s.selectedNodeId,
    })),
  )

  // Actions are stable, so we can select them separately
  const setLastPointerPosition = useEditorStore((s) => s.setLastPointerPosition)
  const setHovered = useEditorStore((s) => s.setHovered)
  const setSelected = useEditorStore((s) => s.setSelected)
  const setDragState = useEditorStore((s) => s.setDragState)
  const setDragPreviewElement = useEditorStore((s) => s.setDragPreviewElement)
  const setDropTarget = useEditorStore((s) => s.setDropTarget)
  const log = useEditorStore((s) => s.log)

  const handleClick = useCallback(
    (e: MouseEvent) => {
      if (
        e.target &&
        !canvasRef.current?.canvasElement?.contains?.(e.target as Node)
      ) {
        return
      }

      if (isDragging || isCanvasTransforming) {
        return
      }

      if (!transformedElementRef) return

      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        e.clientX,
        e.clientY,
      )
      if (selectedNodeId === result?.nodeId) {
        return setSelected(null, null, null)
      }
      if (result) {
        return setSelected(result.iframeId, result.nodeId, result.rect)
      }
      setSelected(null, null, null)
    },
    [
      transformedElementRef,
      iframes,
      isCanvasTransforming,
      isDragging,
      selectedNodeId,
      setSelected,
      canvasRef,
    ],
  )

  useEffect(() => {
    const controller = new AbortController()
    // globally capture drag and pointermove to keep track of the last pointer position
    window.addEventListener(
      'pointermove',
      (e: PointerEvent) => {
        setLastPointerPosition({ x: e.clientX, y: e.clientY })
      },
      { signal: controller.signal },
    )
    window.addEventListener(
      'dragover',
      (e: DragEvent) => {
        setLastPointerPosition({ x: e.clientX, y: e.clientY })
      },
      { signal: controller.signal },
    )
    window.addEventListener('click', handleClick, { signal: controller.signal })
    return () => {
      controller.abort()
    }
  }, [handleClick, setLastPointerPosition])

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (isDragging || !transformedElementRef) return

      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        e.clientX,
        e.clientY,
      )
      if (result) {
        setHovered({
          iframeId: result.iframeId,
          nodeId: result.nodeId,
          rect: result.rect,
          element: result.element,
        })
      } else {
        setHovered(null)
      }
    },
    [transformedElementRef, iframes, isDragging, setHovered],
  )

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!transformedElementRef) return

      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        e.clientX,
        e.clientY,
      )
      if (result) {
        setHovered({
          iframeId: result.iframeId,
          nodeId: result.nodeId,
          rect: result.rect,
          element: result.element,
        })
      }
    },
    [transformedElementRef, iframes, setHovered],
  )

  const handlePointerLeave = useCallback(() => {
    if (!isDragging) {
      setHovered(null)
    }
  }, [isDragging, setHovered])

  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      if (!hoveredElement || !hoveredNodeId || !transformedElementRef) {
        e.preventDefault()
        return
      }

      // Get current hovered state
      const hoveredIframeId = useEditorStore.getState().hoveredIframeId
      const hoveredRect = useEditorStore.getState().hoveredRect

      if (!hoveredIframeId || !hoveredRect) {
        e.preventDefault()
        return
      }

      const scale = getScale(transformedElementRef)
      const preview = createDragPreview(hoveredElement, scale)
      setDragPreviewElement(preview)
      e.dataTransfer.setDragImage(preview, 0, 0)
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', hoveredNodeId)

      setDragState(true, hoveredIframeId, hoveredNodeId)
      setSelected(hoveredIframeId, hoveredNodeId, hoveredRect)
      setHovered(null)

      log(`Drag started: ${hoveredNodeId}`)
    },
    [
      transformedElementRef,
      hoveredElement,
      hoveredNodeId,
      setDragPreviewElement,
      setDragState,
      setSelected,
      setHovered,
      log,
    ],
  )

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'

      if (!transformedElementRef || !draggedIframeId) {
        setDropTarget(null)
        return
      }

      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        e.clientX,
        e.clientY,
      )
      if (!result) {
        setDropTarget(null)
        return
      }

      if (
        result.iframeId === draggedIframeId &&
        result.nodeId === draggedNodeId
      ) {
        setDropTarget(null)
        return
      }

      const draggedIframe = iframes.get(draggedIframeId)
      if (draggedIframe?.iframeRef.current?.contentWindow) {
        const draggedEl =
          draggedIframe.iframeRef.current.contentWindow.document.querySelector(
            `[data-node-id="${draggedNodeId}"]`,
          )
        if (draggedEl?.contains(result.element)) {
          setDropTarget(null)
          return
        }
      }

      const acceptsChildren =
        result.element.getAttribute('data-accepts-children') === 'true'
      const { position, direction } = getDropInfo(
        e.clientX,
        e.clientY,
        result.element,
        result.rect,
        acceptsChildren,
      )

      setDropTarget({
        iframeId: result.iframeId,
        nodeId: result.nodeId,
        position,
        direction,
        rect: result.rect,
      })
    },
    [
      transformedElementRef,
      iframes,
      draggedIframeId,
      draggedNodeId,
      setDropTarget,
    ],
  )

  const handleDragEnd = useCallback(
    (e: React.DragEvent) => {
      const dragPreview = useEditorStore.getState().dragPreviewElement
      if (dragPreview) {
        dragPreview.remove()
        setDragPreviewElement(null)
      }

      // no native action
      e.preventDefault()

      setDragState(false, null, null)
      setDropTarget(null)
      setSelected(null, null, null)
    },
    [setDragPreviewElement, setDragState, setDropTarget, setSelected],
  )

  // Recalculate overlay positions when canvas transform ends
  useEffect(() => {
    if (isCanvasTransforming || !transformedElementRef) return

    const selectedNodeId = useEditorStore.getState().selectedNodeId
    const selectedIframeId = useEditorStore.getState().selectedIframeId
    const lastPointerPosition = useEditorStore.getState().lastPointerPosition

    // Recalculate selected element position
    if (selectedNodeId && selectedIframeId) {
      const rect = calculateScreenRect(
        transformedElementRef,
        iframes,
        selectedIframeId,
        selectedNodeId,
      )
      if (rect) {
        setSelected(selectedIframeId, selectedNodeId, rect)
      }
    }

    // For hovered element, verify it's still under the pointer
    if (lastPointerPosition) {
      const { x, y } = lastPointerPosition
      const result = getElementAtPoint(transformedElementRef, iframes, x, y)

      if (result) {
        setHovered({
          iframeId: result.iframeId,
          nodeId: result.nodeId,
          rect: result.rect,
          element: result.element,
        })
      } else {
        setHovered(null)
      }
    }
  }, [
    isCanvasTransforming,
    transformedElementRef,
    iframes,
    setHovered,
    setSelected,
  ])

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 10,
        cursor: isDragging ? 'grabbing' : hoveredNodeId ? 'grab' : 'default',
        touchAction: 'none',
      }}
      draggable={!!hoveredNodeId}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerLeave={handlePointerLeave}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDrop={handleDragEnd}
    />
  )
}
