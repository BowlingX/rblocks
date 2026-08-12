'use client'

import { useEffect } from 'react'

import type { Editor } from '@tiptap/react'

import { useEditorStoreApi } from '#editor/editor-store-context.jsx'
import * as iframeLayoutObserver from '#editor/iframe-observer.js'
import { useRichTextEditingStoreApi } from '#editor/richtext/richtext-store-context.jsx'
import {
  getElementRect,
  getScale,
  scheduleAfterDomUpdate,
} from '#editor/utils.js'

import type { PageDocument, SchemaRegistry } from '../document.js'

function rectChanged(
  prevPos: { x: number; y: number } | null,
  prevDims: { width: number; height: number } | null,
  nextX: number,
  nextY: number,
  nextW: number,
  nextH: number,
) {
  return (
    prevPos?.x !== nextX ||
    prevPos?.y !== nextY ||
    prevDims?.width !== nextW ||
    prevDims?.height !== nextH
  )
}

interface UseRichTextOverlayPositionParams {
  editor: Editor | null
  isActive: boolean
  iframeId: string | null
  doc: PageDocument<SchemaRegistry>
  nodeId: string
}

export function useRichTextOverlayPosition({
  editor,
  isActive,
  iframeId,
  doc,
  nodeId,
}: UseRichTextOverlayPositionParams) {
  const store = useEditorStoreApi()
  const richTextStore = useRichTextEditingStoreApi()
  useEffect(() => {
    if (!isActive || !editor || editor.isDestroyed) return

    const el = editor.view.dom
    const iframeWin = el.ownerDocument.defaultView
    const iframeEl = iframeWin?.frameElement as HTMLIFrameElement | null
    if (!iframeWin || !iframeEl) return

    const measure = () => {
      const transformedElementRef = store.getState().transformedElementRef
      const canvasEl = transformedElementRef?.current
      if (!canvasEl) return
      const localRect = getElementRect(el)
      const canvasRect = canvasEl.getBoundingClientRect()
      const iframeRect = iframeEl.getBoundingClientRect()
      const scale = getScale(transformedElementRef)
      const canvasX =
        (iframeRect.left - canvasRect.left) / scale + localRect.left
      const canvasY = (iframeRect.top - canvasRect.top) / scale + localRect.top
      const { canvasPosition, dimensions, updatePosition } =
        richTextStore.getState()
      if (
        rectChanged(
          canvasPosition,
          dimensions,
          canvasX,
          canvasY,
          localRect.width,
          localRect.height,
        )
      ) {
        updatePosition(
          { x: canvasX, y: canvasY },
          { width: localRect.width, height: localRect.height },
        )
      }
    }

    measure()

    const ro = new ResizeObserver(measure)
    ro.observe(el)

    if (iframeId) {
      iframeLayoutObserver.subscribe(iframeId, measure)
    }

    let cancelScheduled: (() => void) | null = null
    const handleNodeChange = () => {
      cancelScheduled?.()
      cancelScheduled = scheduleAfterDomUpdate(measure)
    }
    doc.tree.observeNode(nodeId, handleNodeChange)

    return () => {
      ro.disconnect()
      if (iframeId) {
        iframeLayoutObserver.unsubscribe(iframeId, measure)
      }
      doc.tree.unobserveNode(nodeId, handleNodeChange)
      cancelScheduled?.()
    }
  }, [isActive, editor, iframeId, doc, nodeId, store, richTextStore])
}
