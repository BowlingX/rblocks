'use client'

import { useEffect } from 'react'

import { throttle } from 'es-toolkit'

import { getLastPointerPosition } from '../pointer-position.js'
import { useRichTextEditingStore } from '../richtext/richtext-store.js'
import { useEditorStore } from '../store.js'
import { getCanvasPointTransform, getScale } from '../utils.js'
import {
  type PointerAwarenessState,
  type PresenceAwareness,
  POINTER_PUBLISH_INTERVAL_MS,
  publishPointer,
} from './pointer-presence.js'

const roundCoordinate = (value: number) => Math.round(value * 10) / 10

function isCanvasTarget(
  canvasElement: HTMLElement,
  target: EventTarget | null,
) {
  if (!(target instanceof Node)) return false
  if (canvasElement.contains(target)) return true
  return (
    target instanceof Element &&
    target.closest('[data-canvas-overlay]') !== null
  )
}

export function useBroadcastPointer(
  awareness: PresenceAwareness | null,
  docKey: string,
) {
  const canvasElement = useEditorStore((s) => s.canvasElement)
  const interactiveIframeId = useRichTextEditingStore((s) =>
    s.isEditing ? s.iframeId : null,
  )

  useEffect(() => {
    if (!awareness || !canvasElement) return

    let didPublish = false
    const publish = (pointer: PointerAwarenessState | null) => {
      if (pointer === null && !didPublish) return
      didPublish = pointer !== null
      publishPointer(awareness, pointer)
    }

    const throttledMove = throttle((clientX: number, clientY: number) => {
      const { transformedElementRef } = useEditorStore.getState()
      if (!transformedElementRef) return
      const point = getCanvasPointTransform(transformedElementRef).toLocal(
        clientX,
        clientY,
      )
      publish({
        x: roundCoordinate(point.x),
        y: roundCoordinate(point.y),
        doc: docKey,
      })
    }, POINTER_PUBLISH_INTERVAL_MS)

    const clearPointer = () => {
      throttledMove.cancel()
      publish(null)
    }

    const handleMove = (event: PointerEvent | DragEvent) => {
      if (isCanvasTarget(canvasElement, event.target)) {
        throttledMove(event.clientX, event.clientY)
      } else {
        clearPointer()
      }
    }

    const controller = new AbortController()
    const { signal } = controller

    window.addEventListener('pointermove', handleMove, { signal })
    window.addEventListener('dragover', handleMove, { signal })
    window.addEventListener(
      'pointerout',
      (event) => {
        if (event.relatedTarget === null) clearPointer()
      },
      { signal },
    )
    window.addEventListener('blur', clearPointer, { signal })
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.visibilityState === 'hidden') clearPointer()
      },
      { signal },
    )

    const unsubscribeTransformEnd = useEditorStore.subscribe(
      (state, previous) => {
        if (!previous.isCanvasTransforming || state.isCanvasTransforming) return
        if (!didPublish) return
        const last = getLastPointerPosition()
        if (!last) return
        const target = document.elementFromPoint(last.x, last.y)
        if (target && isCanvasTarget(canvasElement, target)) {
          throttledMove(last.x, last.y)
        }
      },
    )

    const interactiveIframe = interactiveIframeId
      ? (useEditorStore.getState().iframes.get(interactiveIframeId)?.iframeRef
          .current ?? null)
      : null
    const iframeDocument = interactiveIframe?.contentDocument
    let removeIframeListener: (() => void) | null = null
    if (interactiveIframe && iframeDocument) {
      const handleIframeMove = (event: PointerEvent) => {
        const { transformedElementRef } = useEditorStore.getState()
        if (!transformedElementRef) return
        const iframeRect = interactiveIframe.getBoundingClientRect()
        const scale = getScale(transformedElementRef)
        throttledMove(
          iframeRect.left + event.clientX * scale,
          iframeRect.top + event.clientY * scale,
        )
      }
      iframeDocument.addEventListener('pointermove', handleIframeMove)
      removeIframeListener = () => {
        iframeDocument.removeEventListener('pointermove', handleIframeMove)
      }
    }

    return () => {
      controller.abort()
      removeIframeListener?.()
      unsubscribeTransformEnd()
      clearPointer()
    }
  }, [awareness, canvasElement, docKey, interactiveIframeId])
}
