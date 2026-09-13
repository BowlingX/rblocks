'use client'

import { type RefObject, useRef } from 'react'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'

import {
  type Transform,
  type ViewportPadding,
  centeredTransform,
  resolveInsets,
} from '../geometry.js'

interface UseInitialCanvasViewOptions {
  canvasRef: RefObject<HTMLDivElement | null>
  contentRef: RefObject<HTMLDivElement | null>
  viewportPaddingRef: RefObject<ViewportPadding | undefined>
  initialView?: 'fit'
  initialTransform: Transform
  centerX: boolean
  centerY: boolean
  setTransform: (transform: Transform) => void
  fitToContent: (options: { immediate: boolean }) => void
}

/** Places the camera once before the first paint: fitted to the content, or centered on the requested axes. */
export function useInitialCanvasView({
  canvasRef,
  contentRef,
  viewportPaddingRef,
  initialView,
  initialTransform,
  centerX,
  centerY,
  setTransform,
  fitToContent,
}: UseInitialCanvasViewOptions) {
  const placedRef = useRef(false)

  useIsoLayoutEffect(() => {
    const canvas = canvasRef.current
    const content = contentRef.current
    if (placedRef.current || !canvas || !content) return
    if (initialView === 'fit') {
      placedRef.current = true
      fitToContent({ immediate: true })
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
    fitToContent,
  ])
}
