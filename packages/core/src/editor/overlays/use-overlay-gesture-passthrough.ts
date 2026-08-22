'use client'

import { type RefObject, useEffect } from 'react'

import { useEditorCanvasContext } from '../canvas/editor-canvas-context.js'

/** Routes canvas pan/zoom gestures from an overlay element to the InfiniteCanvas. */
export function useOverlayGesturePassthrough(
  ref: RefObject<HTMLElement | null>,
  enabled = true,
) {
  const { canvasRef } = useEditorCanvasContext()
  useEffect(() => {
    if (!enabled) return
    const el = ref.current
    const canvas = canvasRef.current
    if (!el || !canvas) return
    return canvas.attachGestureListeners(el, undefined, {
      singleTouchPan: false,
    })
  }, [ref, canvasRef, enabled])
}
