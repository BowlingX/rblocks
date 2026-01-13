'use client'

import { useCallback, type ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useEditorStore } from './editor-store'
import {
  getElementAtPoint,
  getScale,
  getDropInfo,
  createDragPreview,
} from './editor-utils'

interface EditorDragWrapperProps {
  children: ReactNode
}

/**
 * Wrapper that provides a stable draggable container for the entire editor.
 * Handles drag operations from both the canvas and toolbar buttons.
 */
export function EditorDragWrapper({ children }: EditorDragWrapperProps) {
  const {
    transformedElementRef,
    iframes,
    isDragging,
    draggedNodeId,
    draggedIframeId,
  } = useEditorStore(
    useShallow((s) => ({
      transformedElementRef: s.transformedElementRef,
      iframes: s.iframes,
      isDragging: s.isDragging,
      draggedNodeId: s.draggedNodeId,
      draggedIframeId: s.draggedIframeId,
    })),
  )

  const setDropTarget = useEditorStore((s) => s.setDropTarget)
  const setDragState = useEditorStore((s) => s.setDragState)
  const setDragPreviewElement = useEditorStore((s) => s.setDragPreviewElement)
  const setSelected = useEditorStore((s) => s.setSelected)
  const setHovered = useEditorStore((s) => s.setHovered)
  const log = useEditorStore((s) => s.log)

  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      // Check if drag originated from toolbar button
      const target = e.target as HTMLElement
      const isToolbarDrag =
        target.hasAttribute('data-toolbar-drag-handle') ||
        target.closest('[data-toolbar-drag-handle]')

      if (isToolbarDrag) {
        // Drag from toolbar button - use selected node
        const selectedNodeId = useEditorStore.getState().selectedNodeId
        const selectedIframeId = useEditorStore.getState().selectedIframeId

        if (!transformedElementRef || !selectedNodeId || !selectedIframeId) {
          e.preventDefault()
          return
        }

        const iframe = iframes.get(selectedIframeId)
        if (!iframe?.iframeRef.current?.contentWindow) {
          e.preventDefault()
          return
        }

        const element =
          iframe.iframeRef.current.contentWindow.document.querySelector(
            `[data-node-id="${selectedNodeId}"]`,
          )

        if (!element) {
          e.preventDefault()
          return
        }

        const scale = getScale(transformedElementRef)
        const preview = createDragPreview(element, scale)

        e.dataTransfer.setDragImage(preview, 0, 0)
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', selectedNodeId)

        setDragPreviewElement(preview)
        setDragState(true, selectedIframeId, selectedNodeId)
        setHovered(null)

        log(`Drag started from toolbar: ${selectedNodeId}`)
      } else {
        // Drag from canvas - detect element at pointer position
        if (!transformedElementRef) {
          e.preventDefault()
          return
        }

        const result = getElementAtPoint(
          transformedElementRef,
          iframes,
          e.clientX,
          e.clientY,
        )

        if (!result) {
          e.preventDefault()
          return
        }

        const { iframeId, nodeId, rect, element } = result

        const scale = getScale(transformedElementRef)
        const preview = createDragPreview(element, scale)

        e.dataTransfer.setDragImage(preview, 0, 0)
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', nodeId)

        setDragPreviewElement(preview)
        setDragState(true, iframeId, nodeId)
        setSelected(iframeId, nodeId, rect)
        setHovered(null)

        log(`Drag started from canvas: ${nodeId}`)
      }
    },
    [
      transformedElementRef,
      iframes,
      setDragPreviewElement,
      setDragState,
      setSelected,
      setHovered,
      log,
    ],
  )

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      if (!isDragging) return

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

      if (result.iframeId === draggedIframeId && result.nodeId === draggedNodeId) {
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
      isDragging,
      transformedElementRef,
      iframes,
      draggedIframeId,
      draggedNodeId,
      setDropTarget,
    ],
  )

  const handleDragEnd = useCallback(
    (e: React.DragEvent) => {
      if (!isDragging) return

      e.preventDefault()

      const dragPreview = useEditorStore.getState().dragPreviewElement
      if (dragPreview) {
        dragPreview.remove()
        setDragPreviewElement(null)
      }

      setDragState(false, null, null)
      setDropTarget(null)
      setSelected(null, null, null)
    },
    [isDragging, setDragPreviewElement, setDragState, setDropTarget, setSelected],
  )

  return (
    <div
      draggable={false}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDrop={handleDragEnd}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
      }}
    >
      {children}
    </div>
  )
}
