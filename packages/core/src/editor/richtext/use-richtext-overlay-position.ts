'use client'

import { useEffect } from 'react'

import type { Editor } from '@tiptap/react'

import type { PageDocument, SchemaRegistry } from '#cms/document.js'

import * as iframeLayoutObserver from '#frame/iframe-observer.js'
import { scheduleAfterDomUpdate } from '#utils/schedule-after-dom-update.js'

import type { EditorStore } from '../store.js'

import { useEditorStoreApi } from '../editor-store-context.js'
import { getElementRect, getScale } from '../utils.js'
import { useRichTextEditingStoreApi } from './richtext-store-context.js'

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

/** Writes the element's rect in canvas coordinates to the rich-text store when it moved. */
function measureOverlay(
  el: HTMLElement,
  iframeEl: HTMLIFrameElement,
  state: EditorStore,
  richTextStore: ReturnType<typeof useRichTextEditingStoreApi>,
) {
  const canvasEl = state.transformedElementRef?.current
  if (!canvasEl) return
  const { left, top, width, height } = getElementRect(el)
  const canvasRect = canvasEl.getBoundingClientRect()
  const iframeRect = iframeEl.getBoundingClientRect()
  const scale = getScale(state)
  const x = (iframeRect.left - canvasRect.left) / scale + left
  const y = (iframeRect.top - canvasRect.top) / scale + top
  const { canvasPosition, dimensions, updatePosition } =
    richTextStore.getState()
  if (rectChanged(canvasPosition, dimensions, x, y, width, height)) {
    updatePosition({ x, y }, { width, height })
  }
}

interface UseRichTextOverlayPositionParams {
  editor: Editor
  iframeId: string | null
  doc: PageDocument<SchemaRegistry>
  nodeId: string
}

/** Keeps the rich-text editing store's canvas rect of the active editor current. */
export function useRichTextOverlayPosition({
  editor,
  iframeId,
  doc,
  nodeId,
}: UseRichTextOverlayPositionParams) {
  const store = useEditorStoreApi()
  const richTextStore = useRichTextEditingStoreApi()
  useEffect(() => {
    if (editor.isDestroyed) return

    const el = editor.view.dom
    const iframeWin = el.ownerDocument.defaultView
    const iframeEl = iframeWin?.frameElement as HTMLIFrameElement | null
    if (!iframeWin || !iframeEl) return

    const measure = () =>
      measureOverlay(el, iframeEl, store.getState(), richTextStore)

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
  }, [editor, iframeId, doc, nodeId, store, richTextStore])
}
