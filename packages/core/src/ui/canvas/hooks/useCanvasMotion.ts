'use client'

import { type RefObject, useCallback, useLayoutEffect, useRef } from 'react'

import type { Transform } from '../geometry.js'

import { useCameraTransform } from './useCameraTransform.js'
import { useCanvasAnimation } from './useCanvasAnimation.js'
import { useCanvasGestures } from './useCanvasGestures.js'

export interface UseCanvasMotionOptions {
  initialTransform: Transform
  minZoom: number
  maxZoom: number
  reducedMotion?: boolean
  onTransformStart?: () => void
  onTransformEnd?: () => void
  onScaleChange?: (scale: number) => void
}

/** Gestures, camera animations and the drag mode of the canvas camera. */
export function useCanvasMotion(
  canvasRef: RefObject<HTMLDivElement | null>,
  {
    initialTransform,
    minZoom,
    maxZoom,
    reducedMotion,
    ...transformCallbacks
  }: UseCanvasMotionOptions,
) {
  const cancelAnimationRef = useRef<(() => void) | null>(null)

  const { cameraRef, contentRef, onGestureChange, toggleDragMode } =
    useCameraTransform({ initialTransform, ...transformCallbacks })

  const gestures = useCanvasGestures({
    canvasRef,
    cancelAnimationRef,
    initialScale: initialTransform.scale,
    onChange: onGestureChange,
    initialX: initialTransform.x,
    initialY: initialTransform.y,
    minZoom,
    maxZoom,
  })
  const { transformStateRef, setTransform, setIsDragging, setDragModeEnabled } =
    gestures

  const { animateTransform, cancelAnimation } = useCanvasAnimation({
    transformRef: transformStateRef,
    setTransform,
    reducedMotion,
  })

  useLayoutEffect(() => {
    cancelAnimationRef.current = cancelAnimation
  }, [cancelAnimation])

  const setDragMode = useCallback(
    (enabled: boolean) => {
      // Cancel any running animation (e.g. scrollToRect) so it doesn't
      // interfere with drag mode or fire stale transformEnd callbacks.
      if (enabled) cancelAnimation()
      else setIsDragging(false)
      setDragModeEnabled(enabled)
      toggleDragMode(enabled)
    },
    [setDragModeEnabled, setIsDragging, cancelAnimation, toggleDragMode],
  )

  return { ...gestures, cameraRef, contentRef, animateTransform, setDragMode }
}
