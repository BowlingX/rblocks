'use client'

import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { capturePointer } from '#utils/capture-pointer.js'
import { useFrameQueue } from '#utils/use-frame-queue.js'
import { type EditorFrame, snappedFrameWidth } from '#viewport'

import { commitCanvasWrite } from '../canvas-controls/commit-canvas-write.js'
import { usePreviewFrame } from '../editor-frames-context.js'
import { useEditorStoreApi } from '../editor-store-context.js'
import { getScale } from '../utils.js'
import { resizeFrame, useStoredFrames } from './stored-frames.js'

/** How near a common width takes a dragged edge, in pixels on screen. */
const SNAP_DISTANCE = 6
const KEYBOARD_STEP = 10
const KEY_DIRECTIONS: Record<string, 1 | -1> = { ArrowRight: 1, ArrowLeft: -1 }

interface EdgeDrag {
  pointerId: number
  startX: number
  startWidth: number
  scale: number
}

/** Runs `onEscape` before anything else hears of the key. */
function useEscape(enabled: boolean, onEscape: () => void) {
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape') return
        event.stopPropagation()
        onEscape()
      },
      { signal: controller.signal, capture: true },
    )
    return () => controller.abort()
  }, [enabled, onEscape])
}

/** Handlers that drag a frame's right edge: the frame follows live and keeps the width once let go; Escape gives it back. */
export function useFrameEdgeDrag({
  id: iframeId,
  sizeId: id,
  width,
}: EditorFrame) {
  const store = useEditorStoreApi()
  const stored = useStoredFrames()
  const previewFrame = usePreviewFrame()
  const [drag, setDrag] = useState<EdgeDrag | null>(null)

  const show = useCallback(
    (next: number | null) => {
      if (next === null) return
      commitCanvasWrite(iframeId, () => previewFrame({ id, width: next }))
    },
    [id, iframeId, previewFrame],
  )
  const { take, schedule } = useFrameQueue(show)

  const finish = useCallback(
    (next: number | null) => {
      take()
      commitCanvasWrite(iframeId, () => {
        if (next !== null && next !== drag?.startWidth) resizeFrame(id, next)
        previewFrame(null)
        setDrag(null)
      })
    },
    [drag, id, iframeId, previewFrame, take],
  )
  const cancel = useCallback(() => finish(null), [finish])
  useEscape(drag !== null, cancel)
  useEffect(
    () => () => {
      take()
      previewFrame(null)
    },
    [previewFrame, take],
  )

  const handleProps = useMemo(() => {
    const dragged = (event: PointerEvent) => {
      if (drag?.pointerId !== event.pointerId) return null
      const moved = (event.clientX - drag.startX) / drag.scale
      return moved === 0
        ? drag.startWidth
        : snappedFrameWidth(
            stored,
            id,
            drag.startWidth + moved,
            SNAP_DISTANCE / drag.scale,
          )
    }
    const onPointerEnd = (event: PointerEvent) => {
      const next = dragged(event)
      if (next !== null) finish(next)
    }
    return {
      style: { cursor: 'col-resize', touchAction: 'none' },
      onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0 || drag) return
        capturePointer(event)
        setDrag({
          pointerId: event.pointerId,
          startX: event.clientX,
          startWidth: width,
          scale: getScale(store.getState()),
        })
      },
      onPointerMove: (event: PointerEvent) => {
        const next = dragged(event)
        if (next !== null) schedule(next)
      },
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onKeyDown: (event: KeyboardEvent) => {
        const direction = KEY_DIRECTIONS[event.key]
        if (drag || !direction) return
        event.preventDefault()
        resizeFrame(id, width + direction * KEYBOARD_STEP)
      },
    }
  }, [drag, finish, id, schedule, store, stored, width])

  return handleProps
}
