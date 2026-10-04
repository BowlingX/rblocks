import { useCallback, useEffect } from 'react'

import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import type { RichTextEditingStore } from '../richtext/richtext-store.js'
import type { EditorStore } from '../store.js'

import { useEditorStore, useEditorStoreApi } from '../editor-store-context.js'
import * as iframeLayoutObserver from '../iframe-observer.js'
import { useRichTextEditingStoreApi } from '../richtext/richtext-store-context.js'
import { getSelectionInfo } from '../selection.js'
import { scheduleAfterDomUpdate } from '../utils.js'
import { hitTestAt } from './hit-test.js'
import { getRichTextAtPoint } from './richtext-detection.js'

function hoverAtPoint(
  state: EditorStore,
  richText: RichTextEditingStore,
  point: { x: number; y: number },
  docId?: string,
) {
  if (!state.transformedElementRef) return
  const result = hitTestAt(state, point.x, point.y, docId)
  state.setHovered(result)
  richText.setRichTextHovered(result && getRichTextAtPoint(result.hit))
}

function nodeInfo(
  state: EditorStore,
  iframeId: string | null,
  nodeId: string | null,
) {
  if (!state.transformedElementRef || !iframeId || !nodeId) return null
  return getSelectionInfo(
    state.transformedElementRef,
    state.iframes,
    iframeId,
    nodeId,
  )
}

/**
 * Hover resolved from a node id (e.g. a structure tree row) is re-measured by
 * id, so it survives canvas writes while the pointer sits outside the canvas.
 */
function recalculateHover(
  state: EditorStore,
  richText: RichTextEditingStore,
  clearOnMiss: boolean,
  docId?: string,
) {
  if (state.hoveredSource === 'node') {
    const info = nodeInfo(state, state.hoveredIframeId, state.hoveredNodeId)
    if (info) state.setHovered({ ...info, source: 'node' })
    else if (clearOnMiss) state.setHovered(null)
    return
  }
  const position = state.getLastPointerPosition()
  if (position && state.hoveredNodeId) {
    hoverAtPoint(state, richText, position, docId)
  }
}

function recalculateSelection(state: EditorStore, clearOnMiss: boolean) {
  const info = nodeInfo(state, state.selectedIframeId, state.selectedNodeId)
  if (info) state.setSelected(info)
  else if (clearOnMiss) state.setSelected(null)
}

/** Re-runs `recalculateOverlays` on transform end, iframe layout changes and doc tree changes. */
function useRecalculationTriggers(
  doc: PageDocument<SchemaRegistry> | null | undefined,
  recalculateOverlays: (clearOnMiss?: boolean) => void,
) {
  const { transformedElementRef, isCanvasTransforming, layoutIframeId } =
    useEditorStore(
      useShallow((s) => ({
        transformedElementRef: s.transformedElementRef,
        isCanvasTransforming: s.isCanvasTransforming,
        layoutIframeId: s.selectedIframeId || s.hoveredIframeId,
      })),
    )

  useEffect(() => {
    if (isCanvasTransforming || !transformedElementRef) return
    recalculateOverlays()
  }, [isCanvasTransforming, transformedElementRef, recalculateOverlays])

  useEffect(() => {
    if (!transformedElementRef || !layoutIframeId) return
    const handler = () => recalculateOverlays()
    iframeLayoutObserver.subscribe(layoutIframeId, handler)
    return () => {
      iframeLayoutObserver.unsubscribe(layoutIframeId, handler)
    }
  }, [transformedElementRef, layoutIframeId, recalculateOverlays])

  useEffect(() => {
    if (!doc || !transformedElementRef) return

    let cancelScheduled: (() => void) | null = null
    const handleStructureChange = () => {
      cancelScheduled?.()
      cancelScheduled = scheduleAfterDomUpdate(() => recalculateOverlays(true))
    }

    doc.tree.observe(handleStructureChange)
    return () => {
      doc.tree.unobserve(handleStructureChange)
      cancelScheduled?.()
    }
  }, [doc, transformedElementRef, recalculateOverlays])
}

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
  const docId = doc?.ydoc.guid

  const recalculateHoverAtPoint = useCallback(
    (x: number, y: number) => {
      hoverAtPoint(store.getState(), richTextStore.getState(), { x, y }, docId)
    },
    [store, richTextStore, docId],
  )

  /**
   * `clearOnMiss` clears the selection when the node can't be found, used
   * when the doc tree mutated and the node may have been deleted. Also
   * force-broadcasts to the active richtext-editing iframe's layout
   * subscribers, so the inline editor's mask and bubble-menu remeasure
   * against the post-change layout.
   */
  const recalculateOverlays = useCallback(
    (clearOnMiss = false) => {
      if (!store.getState().transformedElementRef) return
      recalculateSelection(store.getState(), clearOnMiss)
      const richText = richTextStore.getState()
      recalculateHover(store.getState(), richText, clearOnMiss, docId)
      if (richText.iframeId) {
        iframeLayoutObserver.notifySubscribers(richText.iframeId)
      }
    },
    [store, richTextStore, docId],
  )

  useRecalculationTriggers(doc, recalculateOverlays)

  return { recalculateHoverAtPoint }
}
