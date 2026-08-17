import { type RefObject, useCallback, useEffect } from 'react'

import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import type { RegisteredIframe } from '../store.js'

import { useEditorStore, useEditorStoreApi } from '../editor-store-context.js'
import * as iframeLayoutObserver from '../iframe-observer.js'
import {
  useRichTextEditingStore,
  useRichTextEditingStoreApi,
} from '../richtext/richtext-store-context.js'
import { getSelectionInfo } from '../selection.js'
import { getElementAtPoint, scheduleAfterDomUpdate } from '../utils.js'
import { getRichTextAtPoint } from './richtext-detection.js'

type TransformedElementRef = RefObject<HTMLElement | null>

function resolveNodeInfo(
  transformedElementRef: TransformedElementRef,
  iframes: Map<string, RegisteredIframe>,
  iframeId: string | null,
  nodeId: string | null,
) {
  if (!iframeId || !nodeId) return null
  return getSelectionInfo(transformedElementRef, iframes, iframeId, nodeId)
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
   * Re-measures hover that was resolved from a node id rather than a pointer
   * hit-test, so it survives canvas writes while the pointer sits outside the
   * canvas (e.g. on a structure tree row).
   */
  const recalculateHoveredNode = useCallback(
    (ref: TransformedElementRef, clearOnMiss?: boolean) => {
      const { hoveredNodeId: nodeId, hoveredIframeId: iframeId } =
        store.getState()
      const info = resolveNodeInfo(ref, iframes, iframeId, nodeId)

      if (info) {
        setHovered({
          iframeId: info.iframeId,
          nodeId: info.nodeId,
          rect: info.rect,
          element: info.element,
          isSymbol: info.isSymbol,
          source: 'node',
        })
      } else if (clearOnMiss) {
        setHovered(null)
      }
    },
    [iframes, store, setHovered],
  )

  const recalculateHover = useCallback(
    (ref: TransformedElementRef, clearOnMiss?: boolean) => {
      const state = store.getState()
      if (state.hoveredSource === 'node') {
        recalculateHoveredNode(ref, clearOnMiss)
        return
      }

      const position = state.getLastPointerPosition()
      if (position && state.hoveredNodeId) {
        recalculateHoverAtPoint(position.x, position.y)
      }
    },
    [store, recalculateHoveredNode, recalculateHoverAtPoint],
  )

  /**
   * `clearOnMiss` clears the selection when the node can't be found —
   * used when the doc tree mutated and the node may have been deleted.
   */
  const recalculateSelection = useCallback(
    (ref: TransformedElementRef, clearOnMiss?: boolean) => {
      const { selectedNodeId: nodeId, selectedIframeId: iframeId } =
        store.getState()
      const info = resolveNodeInfo(ref, iframes, iframeId, nodeId)
      if (info) setSelected(info)
      else if (clearOnMiss) setSelected(null)
    },
    [iframes, store, setSelected],
  )

  /**
   * Also force-broadcasts to the active richtext-editing iframe's layout
   * subscribers, so the inline editor's mask and bubble-menu remeasure
   * against the post-change layout.
   */
  const recalculateOverlays = useCallback(
    ({ clearOnMiss }: { clearOnMiss?: boolean } = {}) => {
      if (!transformedElementRef) return

      recalculateSelection(transformedElementRef, clearOnMiss)
      recalculateHover(transformedElementRef, clearOnMiss)

      const richtextIframeId = richTextStore.getState().iframeId
      if (richtextIframeId) {
        iframeLayoutObserver.notifySubscribers(richtextIframeId)
      }
    },
    [
      transformedElementRef,
      richTextStore,
      recalculateSelection,
      recalculateHover,
    ],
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
