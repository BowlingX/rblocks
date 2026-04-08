'use client'

import React, { memo, type ReactNode, useCallback } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { createDragPreview, DRAG_TYPE_CREATE } from '#ui/dnd-constants'
import {
  NODE_TYPE_SYMBOL_REF,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { useRichTextEditingStore } from '../richtext/richtext-store'
import { type OverlayRect, useEditorStore } from '../store'
import { getDropInfo, getElementAtPoint } from '../utils'
import cssStyles from './editor-drag-wrapper.module.css'

interface EditorDragWrapperProps {
  children: ReactNode
  doc: PageDocument<SchemaRegistry>
}

/**
 * Wrapper that provides a stable draggable container for the entire editor.
 * Handles drag operations from both the canvas and toolbar buttons.
 */
export const EditorDragWrapper = memo(function EditorDragWrapper({
  children,
  doc,
}: EditorDragWrapperProps) {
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
  const isEditingRichText = useRichTextEditingStore((s) => s.isEditing)

  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      // Note: We don't want to allow dragging when rich text editing is active
      if (!transformedElementRef || isEditingRichText) {
        return
      }

      // Determine drag source and get node info
      const target = e.target as HTMLElement
      const isToolbarDrag = target.closest('[data-toolbar-drag-handle]')

      let iframeId: string
      let nodeId: string
      let nodeType: string
      let rect: DOMRect | OverlayRect | undefined

      if (isToolbarDrag) {
        // Drag from toolbar button - use selected node
        const selectedNodeId = useEditorStore.getState().selectedNodeId
        const selectedIframeId = useEditorStore.getState().selectedIframeId

        if (!selectedNodeId || !selectedIframeId) {
          e.preventDefault()
          return
        }

        const iframe = iframes.get(selectedIframeId)
        const foundElement =
          iframe?.iframeRef.current?.contentWindow?.document.querySelector(
            `[data-node-id="${selectedNodeId}"]`,
          )

        if (!foundElement) {
          e.preventDefault()
          return
        }

        const foundType = foundElement.getAttribute('data-type')
        if (!foundType) {
          e.preventDefault()
          return
        }

        iframeId = selectedIframeId
        nodeId = selectedNodeId
        nodeType = foundType
        // rect is undefined for toolbar drag, will update selection state
      } else {
        // Drag from canvas - detect element at pointer position
        const result = getElementAtPoint(
          transformedElementRef,
          iframes,
          e.clientX,
          e.clientY,
          doc.ydoc.guid,
        )

        if (!result) {
          e.preventDefault()
          return
        }

        // FIXME: Replace with reading data from schema
        const resultType = result.element.getAttribute('data-type')
        if (!resultType) {
          e.preventDefault()
          return
        }

        iframeId = result.iframeId
        nodeId = result.nodeId
        nodeType = resultType
        rect = result.rect
      }

      const nodeName = doc.getNodeName(nodeId)
      let label = nodeName ?? doc.registry[nodeType]?.displayLabel ?? nodeType
      if (!nodeName && nodeType === NODE_TYPE_SYMBOL_REF) {
        const symbolId = doc.getSymbolRefId(nodeId)
        if (symbolId) {
          label = doc.getSymbolName(symbolId) ?? 'Symbol'
        }
      }

      const preview = createDragPreview(label)

      e.dataTransfer.setDragImage(preview, 0, 0)
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', nodeId)

      setDragPreviewElement(preview)
      setDragState(true, iframeId, nodeId)
      setHovered(null)

      // Update selection if dragging from canvas
      if (rect) {
        setSelected({ iframeId, nodeId, rect, isSymbol: false })
      }
    },
    [
      transformedElementRef,
      iframes,
      doc,
      setDragPreviewElement,
      setDragState,
      setSelected,
      setHovered,
      isEditingRichText,
    ],
  )

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      const isExternalCreate =
        !isDragging && e.dataTransfer.types.includes(DRAG_TYPE_CREATE)

      if (!isDragging && !isExternalCreate) return

      e.preventDefault()
      e.dataTransfer.dropEffect = isExternalCreate ? 'copy' : 'move'

      if (!transformedElementRef) {
        setDropTarget(null)
        return
      }

      // For internal drags, we need the iframe ID of the dragged node
      if (!isExternalCreate && !draggedIframeId) {
        setDropTarget(null)
        return
      }

      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        e.clientX,
        e.clientY,
      )

      // skip results in case we try to drop on ourself
      if (!result || (!isExternalCreate && result.nodeId === draggedNodeId)) {
        setDropTarget(null)
        return
      }

      // Check if dropping onto a descendant of the dragged node
      if (!isExternalCreate && draggedIframeId) {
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
      }

      // FIXME: Replace with schema check
      const acceptsChildren =
        result.element.getAttribute('data-accepts-children') === 'true'
      const { position, direction } = getDropInfo(
        e.clientX,
        e.clientY,
        result.element,
        result.rect,
        acceptsChildren,
      )

      // Get slot info if dropping inside a slot
      let targetNodeId = result.nodeId
      let slotName: string | undefined | null

      if (
        position === 'inside' &&
        result.slotElement &&
        result.slotOwnerNodeId
      ) {
        targetNodeId = result.slotOwnerNodeId
        slotName = result.slotElement.getAttribute('data-slot')
      }

      setDropTarget({
        iframeId: result.iframeId,
        nodeId: targetNodeId,
        position,
        direction,
        rect: result.rect,
        slotName,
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

  const handleDragLeave = useCallback(
    (e: React.DragEvent) => {
      const relatedTarget = e.relatedTarget as Node | null
      const wrapper = e.currentTarget as HTMLElement
      if (!wrapper.contains(relatedTarget)) {
        setDropTarget(null)
      }
    },
    [setDropTarget],
  )

  const endDrag = useCallback(() => {
    const dragPreview = useEditorStore.getState().dragPreviewElement
    if (dragPreview) {
      dragPreview.remove()
      setDragPreviewElement(null)
    }

    setDragState(false, null, null)
    setDropTarget(null)
    setSelected(null)
  }, [setDragPreviewElement, setDragState, setDropTarget, setSelected])

  const handleDragEnd = useCallback(
    (e: React.DragEvent) => {
      if (!isDragging) return
      e.preventDefault()
      endDrag()
    },
    [isDragging, endDrag],
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()

      const state = useEditorStore.getState()
      const { dropTarget: target } = state

      const componentType = e.dataTransfer.getData(DRAG_TYPE_CREATE)

      if (target) {
        try {
          if (componentType) {
            doc.addNodeRelativeTo(
              target.nodeId,
              target.position,
              componentType,
              undefined,
              target.slotName ?? undefined,
            )
          } else if (state.draggedNodeId) {
            doc.moveNodeRelativeTo(
              state.draggedNodeId,
              target.nodeId,
              target.position,
              target.slotName ?? undefined,
            )
          }
        } catch {
          // FIXME: check how we want to handle error messages here
          // FIXME: We should probably visualize that something cannot be dropped somewhere
          // Invalid drop position
        }
      }

      endDrag()
    },
    [doc, endDrag],
  )

  return (
    <div
      role="application"
      className={cssStyles['root']}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDragEnd={handleDragEnd}
      onDrop={handleDrop}
    >
      {children}
    </div>
  )
})
