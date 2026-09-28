'use client'

import { type RefObject, useRef, useLayoutEffect } from 'react'

import {
  type InitialView,
  type Transform,
  type ViewportPadding,
  centeredTransform,
  resolveInsets,
} from '../geometry.js'

interface UseInitialCanvasViewOptions {
  canvasRef: RefObject<HTMLDivElement | null>
  contentRef: RefObject<HTMLDivElement | null>
  viewportPaddingRef: RefObject<ViewportPadding | undefined>
  initialView: InitialView | undefined
  initialTransform: Transform
  centerX: boolean
  centerY: boolean
  setTransform: (transform: Transform) => void
  resetView: (immediate: boolean) => void
}

/** Places the camera once before the first paint: the `initialView` fit, or centered on the requested axes. */
export function useInitialCanvasView({
  canvasRef,
  contentRef,
  viewportPaddingRef,
  initialView,
  initialTransform,
  centerX,
  centerY,
  setTransform,
  resetView,
}: UseInitialCanvasViewOptions) {
  const placedRef = useRef(false)

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const content = contentRef.current
    if (placedRef.current || !canvas || !content) return
    if (initialView) {
      placedRef.current = true
      resetView(true)
      return
    }
    if (!centerX && !centerY) return
    placedRef.current = true
    const { width, height } = content.getBoundingClientRect()
    setTransform(
      centeredTransform({
        canvasRect: canvas.getBoundingClientRect(),
        insets: resolveInsets(viewportPaddingRef.current),
        content: { x: 0, y: 0, width, height },
        base: initialTransform,
        centerX,
        centerY,
      }),
    )
  }, [
    canvasRef,
    contentRef,
    viewportPaddingRef,
    initialView,
    initialTransform,
    centerX,
    centerY,
    setTransform,
    resetView,
  ])
}
