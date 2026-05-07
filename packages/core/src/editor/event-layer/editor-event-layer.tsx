'use client'

import type React from 'react'
import { memo, useCallback, useEffect } from 'react'

import { clsx } from 'clsx'
import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import { useDocumentNavigation } from '../document-navigation.js'
import { useRichTextEditingStore } from '../richtext/richtext-store.js'
import { getSelectionInfo } from '../selection.js'
import { useEditorStore } from '../store.js'
import { getElementAtPoint } from '../utils.js'
import cssStyles from './editor-event-layer.module.css'
import { getRichTextAtPoint } from './richtext-detection.js'
import { useOverlayRecalculation } from './use-overlay-recalculation.js'

interface EditorEventLayerProps {
  doc?: PageDocument<SchemaRegistry> | null
}

export const EditorEventLayer = memo(function EditorEventLayer({
  doc,
}: EditorEventLayerProps) {
  // Select all state in one selector with shallow comparison
  const {
    transformedElementRef,
    canvasElement,
    iframes,
    isCanvasTransforming,
    isDragging,
    hoveredNodeId,
    selectedNodeId,
    selectedIframeId,
  } = useEditorStore(
    useShallow((s) => ({
      transformedElementRef: s.transformedElementRef,
      canvasElement: s.canvasElement,
      iframes: s.iframes,
      isCanvasTransforming: s.isCanvasTransforming,
      isDragging: s.isDragging,
      hoveredNodeId: s.hoveredNodeId,
      selectedNodeId: s.selectedNodeId,
      selectedIframeId: s.selectedIframeId,
    })),
  )

  // Actions are stable, so we can select them separately
  const setLastPointerPosition = useEditorStore((s) => s.setLastPointerPosition)
  const setHovered = useEditorStore((s) => s.setHovered)
  const setSelected = useEditorStore((s) => s.setSelected)

  // Document navigation
  const navigation = useDocumentNavigation()

  // RichText editing actions
  const startEditing = useRichTextEditingStore((s) => s.startEditing)
  const setRichTextHovered = useRichTextEditingStore(
    (s) => s.setRichTextHovered,
  )
  const isEditingRichText = useRichTextEditingStore((s) => s.isEditing)
  const isRichTextHovered = useRichTextEditingStore((s) =>
    Boolean(s.hoveredRichText?.rect),
  )

  // Overlay recalculation (canvas transform, iframe layout, tree changes)
  const { recalculateHoverAtPoint } = useOverlayRecalculation(doc)

  const handleClick = useCallback(
    (e: MouseEvent) => {
      if (e.target && !canvasElement?.contains?.(e.target as Node)) {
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
        doc?.ydoc.guid,
      )

      // unselect if we select the (exact) same item again.
      // ... but allow selecting the same node in a different frame
      if (
        selectedNodeId === result?.nodeId &&
        selectedIframeId === result?.iframeId
      ) {
        return setSelected(null)
      }
      if (result) {
        // Get full selection info including parent
        const selectionInfo = getSelectionInfo(
          transformedElementRef,
          iframes,
          result.iframeId,
          result.nodeId,
        )

        if (selectionInfo) {
          return setSelected(selectionInfo)
        }
      }
      setSelected(null)
    },
    [
      transformedElementRef,
      canvasElement,
      iframes,
      isCanvasTransforming,
      isDragging,
      selectedNodeId,
      setSelected,
      selectedIframeId,
      doc,
    ],
  )

  // Handle double-click to enter richtext inline editing
  const handleDoubleClick = useCallback(
    (e: MouseEvent) => {
      // Skip if already editing, dragging, or transforming
      if (isEditingRichText || isDragging || isCanvasTransforming) return
      if (!transformedElementRef || !doc) return

      // Only handle clicks inside canvas
      if (e.target && !canvasElement?.contains?.(e.target as Node)) {
        return
      }

      // Find element at click point
      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        e.clientX,
        e.clientY,
        doc?.ydoc.guid,
      )
      if (!result) return

      if (result.isSymbol && result.symbolRefId && navigation) {
        navigation.pushSymbol(result.symbolRefId)
        setSelected(null)
        setHovered(null)
        return
      }

      // Find richtext field at click point
      const richText = getRichTextAtPoint(
        transformedElementRef,
        iframes,
        result.iframeId,
        e.clientX,
        e.clientY,
      )
      if (!richText) return

      // Get Y.XmlFragment from document API
      const fragment = doc.getRichTextFragment(
        richText.nodeId,
        richText.fieldPath,
      )
      if (!fragment) return

      // Get field metadata for nodeClasses, singleBlock, and wrapperClass
      const fieldMeta = doc.getNodeFieldMeta(
        richText.nodeId,
        richText.fieldPath,
      )
      const nodeClasses =
        fieldMeta?.widget === 'richtext' ? fieldMeta.nodeClasses : undefined
      const singleBlock =
        fieldMeta?.widget === 'richtext' ? fieldMeta.singleBlock : undefined
      const wrapperClass =
        fieldMeta?.widget === 'richtext' ? fieldMeta.wrapperClass : undefined

      // Clear selection when entering richtext editing mode
      setSelected(null)
      setHovered(null)

      // Start editing — the overlay's recalculate() effect handles
      // position and dimensions from the iframe element directly
      startEditing({
        iframeId: result.iframeId,
        nodeId: richText.nodeId,
        fieldPath: richText.fieldPath,
        fragment,
        nodeClasses,
        singleBlock,
        wrapperClass,
      })
    },
    [
      transformedElementRef,
      canvasElement,
      iframes,
      isCanvasTransforming,
      isDragging,
      isEditingRichText,
      doc,
      navigation,
      startEditing,
      setSelected,
      setHovered,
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
    window.addEventListener('click', handleClick, {
      signal: controller.signal,
    })
    window.addEventListener('dblclick', handleDoubleClick, {
      signal: controller.signal,
    })
    return () => {
      controller.abort()
    }
  }, [handleClick, handleDoubleClick, setLastPointerPosition])

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (isDragging) return
      recalculateHoverAtPoint(e.clientX, e.clientY)
    },
    [isDragging, recalculateHoverAtPoint],
  )

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!transformedElementRef) return

      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        e.clientX,
        e.clientY,
        doc?.ydoc.guid,
      )
      if (result) {
        setHovered({
          iframeId: result.iframeId,
          nodeId: result.nodeId,
          rect: result.rect,
          element: result.element,
          isSymbol: result.isSymbol,
        })
      }
    },
    [transformedElementRef, iframes, setHovered, doc],
  )

  const handlePointerLeave = useCallback(() => {
    if (!isDragging) {
      setHovered(null)
      setRichTextHovered(null)
    }
  }, [isDragging, setHovered, setRichTextHovered])

  return (
    <div
      className={clsx(
        cssStyles['root'],
        isEditingRichText && cssStyles['rootEditing'],
        isRichTextHovered && cssStyles['rootRichTextHovered'],
        !isRichTextHovered && isDragging && cssStyles['rootDragging'],
        !isRichTextHovered &&
          !isDragging &&
          hoveredNodeId &&
          cssStyles['rootGrab'],
      )}
      draggable={!isEditingRichText}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerLeave={handlePointerLeave}
    />
  )
})
