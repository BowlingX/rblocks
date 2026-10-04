'use client'

import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { Transform } from '../geometry.js'

import {
  type SharedGestureState,
  attachGestures,
  createSharedGestureState,
} from './gesture-listeners.js'

export type { Transform }

export type AttachGestureListeners = (
  target: Document | HTMLElement,
  translateClient?: (
    clientX: number,
    clientY: number,
  ) => { x: number; y: number },
  options?: { singleTouchPan?: boolean },
) => () => void

interface UseCanvasGesturesOptions {
  canvasRef: React.RefObject<HTMLDivElement | null>
  cancelAnimationRef: React.RefObject<(() => void) | null>
  onChange: (change: Transform, isDragging: boolean) => void
  initialX: number
  initialY: number
  initialScale: number
  minZoom: number
  maxZoom: number
}

function usePreventBrowserZoom(
  canvasRef: React.RefObject<HTMLDivElement | null>,
) {
  useEffect(() => {
    if (!canvasRef.current) return
    const controller = new AbortController()
    const options = { signal: controller.signal, capture: true }
    document.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey || e.metaKey) e.preventDefault()
      },
      { ...options, passive: false },
    )
    for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
      document.addEventListener(type, (e) => e.preventDefault(), options)
    }
    return () => controller.abort()
  }, [canvasRef])
}

function usePointerDragPan(
  dragModeEnabled: boolean,
  isDragging: boolean,
  setIsDragging: (dragging: boolean) => void,
  transformStateRef: React.RefObject<Transform>,
  setTransform: (next: (prev: Transform) => Transform) => void,
) {
  const dragStartRef = useRef({ x: 0, y: 0, transformX: 0, transformY: 0 })

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!dragModeEnabled || e.button !== 0) return

      // Blur any focused element before preventing default,
      // since preventDefault() suppresses the native blur-on-click.
      if (
        document.activeElement instanceof HTMLElement &&
        document.activeElement !== document.body
      ) {
        document.activeElement.blur()
      }

      e.preventDefault()
      setIsDragging(true)
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        transformX: transformStateRef.current.x,
        transformY: transformStateRef.current.y,
      }
      ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    },
    [dragModeEnabled, setIsDragging, transformStateRef],
  )

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging) return
      const start = dragStartRef.current
      setTransform((prev) => ({
        ...prev,
        x: start.transformX + e.clientX - start.x,
        y: start.transformY + e.clientY - start.y,
      }))
    },
    [isDragging, setTransform],
  )

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging) return
      setIsDragging(false)
      ;(e.target as HTMLElement).releasePointerCapture(e.pointerId)
    },
    [isDragging, setIsDragging],
  )

  return { handlePointerDown, handlePointerMove, handlePointerUp }
}

function useTransformState(
  initial: Transform,
  isDragging: boolean,
  onChange: UseCanvasGesturesOptions['onChange'],
) {
  const transformStateRef = useRef<Transform>(initial)

  // Ref, not a dep: keeps setTransform stable so the native gesture listeners survive drag transitions.
  const isDraggingRef = useRef(isDragging)
  useEffect(() => {
    isDraggingRef.current = isDragging
  }, [isDragging])

  const setTransform = useCallback(
    (newTransform: Transform | ((prev: Transform) => Transform)) => {
      transformStateRef.current =
        typeof newTransform === 'function'
          ? newTransform(transformStateRef.current)
          : newTransform
      onChange(transformStateRef.current, isDraggingRef.current)
    },
    [onChange],
  )

  useEffect(() => {
    onChange(transformStateRef.current, false)
  }, [onChange])

  return { transformStateRef, setTransform }
}

function useGestureAttacher(
  {
    canvasRef,
    cancelAnimationRef,
    minZoom,
    maxZoom,
  }: Pick<
    UseCanvasGesturesOptions,
    'canvasRef' | 'cancelAnimationRef' | 'minZoom' | 'maxZoom'
  >,
  transformStateRef: React.RefObject<Transform>,
  setTransform: (next: Transform | ((prev: Transform) => Transform)) => void,
) {
  const sharedRef = useRef<SharedGestureState>(createSharedGestureState())

  const attachGestureListeners = useCallback<AttachGestureListeners>(
    (target, translateClient, options) => {
      const controller = new AbortController()
      attachGestures(target, {
        shared: sharedRef.current,
        local: { isInGesture: false, lastTouchCenter: null },
        signal: controller.signal,
        translate: translateClient ?? ((x, y) => ({ x, y })),
        singleTouchPan: options?.singleTouchPan ?? true,
        zoomLimits: { minZoom, maxZoom },
        canvasRect: () => canvasRef.current?.getBoundingClientRect(),
        cancelAnimation: () => cancelAnimationRef.current?.(),
        getTransform: () => transformStateRef.current,
        setTransform,
      })
      return () => controller.abort()
    },
    [
      canvasRef,
      cancelAnimationRef,
      transformStateRef,
      setTransform,
      minZoom,
      maxZoom,
    ],
  )

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    return attachGestureListeners(canvas)
  }, [canvasRef, attachGestureListeners])

  return attachGestureListeners
}

export function useCanvasGestures(options: UseCanvasGesturesOptions) {
  const { canvasRef, initialX, initialY, initialScale, onChange } = options
  const [dragModeEnabled, setDragModeEnabled] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const { transformStateRef, setTransform } = useTransformState(
    { x: initialX, y: initialY, scale: initialScale },
    isDragging,
    onChange,
  )

  usePreventBrowserZoom(canvasRef)
  const attachGestureListeners = useGestureAttacher(
    options,
    transformStateRef,
    setTransform,
  )

  const { handlePointerDown, handlePointerMove, handlePointerUp } =
    usePointerDragPan(
      dragModeEnabled,
      isDragging,
      setIsDragging,
      transformStateRef,
      setTransform,
    )

  return useMemo(
    () => ({
      transformStateRef,
      isDragging,
      setIsDragging,
      setTransform,
      attachGestureListeners,
      dragModeEnabled,
      setDragModeEnabled,
      handlePointerDown,
      handlePointerMove,
      handlePointerUp,
    }),
    [
      transformStateRef,
      dragModeEnabled,
      handlePointerDown,
      handlePointerMove,
      handlePointerUp,
      setTransform,
      attachGestureListeners,
      isDragging,
    ],
  )
}
