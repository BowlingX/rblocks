import { useCallback, useEffect } from 'react'

import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import { useEditorStore, useEditorStoreApi } from '../editor-store-context.js'
import * as iframeLayoutObserver from '../iframe-observer.js'
import {
  useRichTextEditingStore,
  useRichTextEditingStoreApi,
} from '../richtext/richtext-store-context.js'
import { getSelectionInfo } from '../selection.js'
import { getElementAtPoint, scheduleAfterDomUpdate } from '../utils.js'
import { getRichTextAtPoint } from './richtext-detection.js'

/**
 * Recalculates selection and hover overlay positions on canvas transform
 * end, iframe layout changes, and document tree structure changes.
 * Returns `recalculateHoverAtPoint` for use in pointer event handlers.
 */
export function useOverlayRecalculation(
  doc: PageDocument<SchemaRegistry> | null | undefined,
) {
  const store = useEditorStoreApi()
  const richTextStore = useRichTextEditingStoreApi()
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

        const richText = getRichTextAtPoint(result.hit)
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

  /**
   * `clearOnMiss` clears the selection when the node can't be found —
   * used when the doc tree mutated and the node may have been deleted.
   */
  const recalculateSelection = useCallback(
    ({ clearOnMiss }: { clearOnMiss?: boolean } = {}) => {
      if (!transformedElementRef) return

      const { selectedNodeId: nodeId, selectedIframeId: iframeId } =
        store.getState()

      if (!nodeId || !iframeId) return
      const selectionInfo = getSelectionInfo(
        transformedElementRef,
        iframes,
        iframeId,
        nodeId,
      )
      if (selectionInfo) setSelected(selectionInfo)
      else if (clearOnMiss) setSelected(null)
    },
    [transformedElementRef, iframes, store, setSelected],
  )

  /**
   * Also force-broadcasts to the active richtext-editing iframe's layout
   * subscribers, so the inline editor's mask and bubble-menu remeasure
   * against the post-change layout.
   */
  const recalculateOverlays = useCallback(
    ({ clearOnMiss }: { clearOnMiss?: boolean } = {}) => {
      recalculateSelection({ clearOnMiss })

      const state = store.getState()
      const lastPointerPosition = state.getLastPointerPosition()
      if (lastPointerPosition && state.hoveredNodeId) {
        recalculateHoverAtPoint(lastPointerPosition.x, lastPointerPosition.y)
      }

      const richtextIframeId = richTextStore.getState().iframeId
      if (richtextIframeId) {
        iframeLayoutObserver.notifySubscribers(richtextIframeId)
      }
    },
    [store, richTextStore, recalculateSelection, recalculateHoverAtPoint],
  )

  useEffect(() => {
    if (isCanvasTransforming || !transformedElementRef) return
    recalculateOverlays()
  }, [isCanvasTransforming, transformedElementRef, recalculateOverlays])

  useEffect(() => {
    const iframe = selectedIframeId || hoveredIframeId
    if (!transformedElementRef || !iframe) return

    const handler = () => recalculateOverlays()
    iframeLayoutObserver.subscribe(iframe, handler)
    return () => {
      iframeLayoutObserver.unsubscribe(iframe, handler)
    }
  }, [
    transformedElementRef,
    selectedIframeId,
    recalculateOverlays,
    hoveredIframeId,
  ])

  useEffect(() => {
    if (!doc || !transformedElementRef) return

    let cancelScheduled: (() => void) | null = null

    const handleStructureChange = () => {
      cancelScheduled?.()
      cancelScheduled = scheduleAfterDomUpdate(() => {
        recalculateOverlays({ clearOnMiss: true })
      })
    }

    doc.tree.observe(handleStructureChange)

    return () => {
      doc.tree.unobserve(handleStructureChange)
      cancelScheduled?.()
    }
  }, [doc, transformedElementRef, recalculateOverlays])

  return { recalculateHoverAtPoint }
}
