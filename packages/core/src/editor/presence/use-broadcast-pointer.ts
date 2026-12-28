'use client'

import { useEffect } from 'react'

import { throttle } from 'es-toolkit'

import type { EditorStoreApi } from '../store.js'

import { useEditorStore, useEditorStoreApi } from '../editor-store-context.js'
import { useRichTextEditingStore } from '../richtext/richtext-store-context.js'
import { getScale, isCanvasOverlayElement } from '../utils.js'
import { anchorPointer } from './pointer-anchor.js'
import {
  type PointerAwarenessState,
  type PresenceAwareness,
  POINTER_PUBLISH_INTERVAL_MS,
  publishPointer,
} from './pointer-presence.js'

function isCanvasTarget(
  canvasElement: HTMLElement,
  target: EventTarget | null,
) {
  if (!(target instanceof Node)) return false
  if (canvasElement.contains(target)) return true
  return target instanceof Element && isCanvasOverlayElement(target)
}

/** The document pointers are over: its key in the room and the id its nodes carry. */
export interface PointerDocument {
  key: string
  id: string | undefined
}

function createPointerPublisher(
  store: EditorStoreApi,
  awareness: PresenceAwareness,
  { key, id }: PointerDocument,
) {
  let didPublish = false
  const publish = (pointer: PointerAwarenessState | null) => {
    if (pointer === null && !didPublish) return
    didPublish = pointer !== null
    publishPointer(awareness, pointer)
  }

  const move = throttle((clientX: number, clientY: number) => {
    const state = store.getState()
    if (!state.transformedElementRef) return
    const anchor = anchorPointer(state, clientX, clientY, id)
    publish(anchor && { ...anchor, doc: key })
  }, POINTER_PUBLISH_INTERVAL_MS)

  const clear = () => {
    move.cancel()
    publish(null)
  }

  return { move, clear, hasPublished: () => didPublish }
}

function listenForWindowPointer(
  canvasElement: HTMLElement,
  pointer: ReturnType<typeof createPointerPublisher>,
  signal: AbortSignal,
) {
  const handleMove = (event: PointerEvent | DragEvent) => {
    if (isCanvasTarget(canvasElement, event.target)) {
      pointer.move(event.clientX, event.clientY)
    } else {
      pointer.clear()
    }
  }

  window.addEventListener('pointermove', handleMove, { signal })
  window.addEventListener('dragover', handleMove, { signal })
  window.addEventListener(
    'pointerout',
    (event) => {
      if (event.relatedTarget === null) pointer.clear()
    },
    { signal },
  )
  window.addEventListener('blur', pointer.clear, { signal })
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.visibilityState === 'hidden') pointer.clear()
    },
    { signal },
  )
}

function listenForIframePointer(
  store: EditorStoreApi,
  iframeId: string | null,
  move: (clientX: number, clientY: number) => void,
) {
  const iframe = iframeId
    ? store.getState().iframes.get(iframeId)?.iframeRef.current
    : null
  const iframeDocument = iframe?.contentDocument
  if (!iframe || !iframeDocument) return
  const handleIframeMove = (event: PointerEvent) => {
    const state = store.getState()
    if (!state.transformedElementRef) return
    const iframeRect = iframe.getBoundingClientRect()
    const scale = getScale(state)
    move(
      iframeRect.left + event.clientX * scale,
      iframeRect.top + event.clientY * scale,
    )
  }
  iframeDocument.addEventListener('pointermove', handleIframeMove)
  return () => {
    iframeDocument.removeEventListener('pointermove', handleIframeMove)
  }
}

export function useBroadcastPointer(
  awareness: PresenceAwareness | null,
  { key, id }: PointerDocument,
) {
  const store = useEditorStoreApi()
  const canvasElement = useEditorStore((s) => s.canvasElement)
  const interactiveIframeId = useRichTextEditingStore((s) =>
    s.isEditing ? s.iframeId : null,
  )

  useEffect(() => {
    if (!awareness || !canvasElement) return
    const pointer = createPointerPublisher(store, awareness, { key, id })
    const controller = new AbortController()
    listenForWindowPointer(canvasElement, pointer, controller.signal)

    const unsubscribeTransformEnd = store.subscribe((state, previous) => {
      if (!previous.isCanvasTransforming || state.isCanvasTransforming) return
      if (!pointer.hasPublished()) return
      const last = store.getState().getLastPointerPosition()
      if (!last) return
      const target = document.elementFromPoint(last.x, last.y)
      if (target && isCanvasTarget(canvasElement, target)) {
        pointer.move(last.x, last.y)
      }
    })

    const removeIframeListener = listenForIframePointer(
      store,
      interactiveIframeId,
      pointer.move,
    )

    return () => {
      controller.abort()
      removeIframeListener?.()
      unsubscribeTransformEnd()
      pointer.clear()
    }
  }, [awareness, canvasElement, key, id, interactiveIframeId, store])
}
