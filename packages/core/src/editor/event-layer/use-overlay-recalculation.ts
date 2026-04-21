import { useCallback, useEffect } from 'react'

import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import * as iframeLayoutObserver from '../iframe-observer.js'
import { useRichTextEditingStore } from '../richtext/richtext-store.js'
import { getSelectionInfo } from '../selection.js'
import { useEditorStore } from '../store.js'
import { getElementAtPoint, scheduleAfterDomUpdate } from '../utils.js'
import { getRichTextAtPoint } from './richtext-detection.js'

/**
 * Recalculates selection and hover overlay positions in response to:
 * 1. Canvas transform ending (zoom/pan)
 * 2. Iframe layout changes (element resizes within iframe)
 * 3. Document tree structure changes (node moves/deletions via CRDT)
 *
 * Returns `recalculateHoverAtPoint` for use in pointer event handlers.
 */
export function useOverlayRecalculation(
  doc: PageDocument<SchemaRegistry> | null | undefined,
) {
  const {
    transformedElementRef,
    iframes,
    isCanvasTransforming,
    selectedIframeId,
    hoveredIframeId,
  } = useEditorStore(
    useShallow((s) => ({
      transformedElementRef: s.transformedElementRef,
      iframes: s.iframes,
      isCanvasTransforming: s.isCanvasTransforming,
      selectedIframeId: s.selectedIframeId,
      hoveredIframeId: s.hoveredIframeId,
    })),
  )

  const setSelected = useEditorStore((s) => s.setSelected)
  const setHovered = useEditorStore((s) => s.setHovered)
  const setRichTextHovered = useRichTextEditingStore(
    (s) => s.setRichTextHovered,
  )

  // Shared helper: recalculate hover + richtext hover at a screen point
  const recalculateHoverAtPoint = useCallback(
    (screenX: number, screenY: number) => {
      if (!transformedElementRef) return

      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        screenX,
        screenY,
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

        const richText = getRichTextAtPoint(
          transformedElementRef,
          iframes,
          result.iframeId,
          screenX,
          screenY,
        )
        if (richText) {
          setRichTextHovered({
            iframeId: richText.iframeId,
            nodeId: richText.nodeId,
            fieldPath: richText.fieldPath,
            rect: richText.screenRect,
          })
        } else {
          setRichTextHovered(null)
        }
      } else {
        setHovered(null)
        setRichTextHovered(null)
      }
    },
    [transformedElementRef, iframes, setHovered, setRichTextHovered, doc],
  )

  // Recalculate selection overlay from current store state
  const recalculateSelection = useCallback(() => {
    if (!transformedElementRef) return

    const state = useEditorStore.getState()
    const { selectedNodeId: nodeId, selectedIframeId: iframeId } = state

    if (nodeId && iframeId) {
      const selectionInfo = getSelectionInfo(
        transformedElementRef,
        iframes,
        iframeId,
        nodeId,
      )
      if (selectionInfo) {
        setSelected(selectionInfo)
      }
    }
  }, [transformedElementRef, iframes, setSelected])

  // Recalculate all overlays (selection + hover at last pointer position)
  const recalculateOverlays = useCallback(() => {
    recalculateSelection()

    const { lastPointerPosition, hoveredNodeId } = useEditorStore.getState()
    if (lastPointerPosition && hoveredNodeId) {
      recalculateHoverAtPoint(lastPointerPosition.x, lastPointerPosition.y)
    }
  }, [recalculateSelection, recalculateHoverAtPoint])

  // Recalculate when canvas transform ends
  useEffect(() => {
    if (isCanvasTransforming || !transformedElementRef) return
    recalculateOverlays()
  }, [isCanvasTransforming, transformedElementRef, recalculateOverlays])

  // Subscribe to the iframe layout observer for selection / hover recalculation
  useEffect(() => {
    const iframe = selectedIframeId || hoveredIframeId
    if (!transformedElementRef || !iframe) return

    iframeLayoutObserver.subscribe(iframe, recalculateOverlays)

    return () => {
      iframeLayoutObserver.unsubscribe(iframe, recalculateOverlays)
    }
  }, [
    transformedElementRef,
    selectedIframeId,
    recalculateOverlays,
    hoveredIframeId,
  ])

  // Observe document tree structure changes
  useEffect(() => {
    if (!doc || !transformedElementRef) return

    let cancelScheduled: (() => void) | null = null

    const handleStructureChange = () => {
      cancelScheduled?.()
      cancelScheduled = scheduleAfterDomUpdate(() => {
        const state = useEditorStore.getState()
        const {
          selectedNodeId: nodeId,
          selectedIframeId: iframeId,
          lastPointerPosition,
          hoveredNodeId,
        } = state

        if (nodeId && iframeId) {
          const selectionInfo = getSelectionInfo(
            transformedElementRef,
            iframes,
            iframeId,
            nodeId,
          )
          if (selectionInfo) {
            setSelected(selectionInfo)
          } else {
            setSelected(null)
          }
        }

        if (lastPointerPosition && hoveredNodeId) {
          recalculateHoverAtPoint(lastPointerPosition.x, lastPointerPosition.y)
        }
      })
    }

    doc.tree.observe(handleStructureChange)

    return () => {
      doc.tree.unobserve(handleStructureChange)
      cancelScheduled?.()
    }
  }, [
    doc,
    transformedElementRef,
    iframes,
    setSelected,
    recalculateHoverAtPoint,
  ])

  return { recalculateHoverAtPoint }
}
