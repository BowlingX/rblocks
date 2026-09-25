'use client'

import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  type Transform,
  clamp,
  computePinchTransform,
  computeWheelScale,
  zoomAtPoint,
} from '../geometry.js'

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

export function useCanvasGestures({
  canvasRef,
  cancelAnimationRef,
  initialX,
  initialY,
  initialScale,
  minZoom,
  maxZoom,
  onChange,
}: UseCanvasGesturesOptions) {
  const gestureRef = useRef<{
    startScale: number
    startTransform: Transform
    centerPoint: { x: number; y: number }
  } | null>(null)

  const pinchRef = useRef<{
    lastDistance: number
    lastCenter: { x: number; y: number }
  } | null>(null)

  const touchPanRef = useRef<{
    lastX: number
    lastY: number
  } | null>(null)

  const transformStateRef = useRef<Transform>({
    x: initialX,
    y: initialY,
    scale: initialScale,
  })

  const wheelRef = useRef({ lastTime: 0, ctrlHeld: false })

  const [dragModeEnabled, setDragModeEnabled] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const dragStartRef = useRef({ x: 0, y: 0, transformX: 0, transformY: 0 })

  // Ref, not a dep: keeps setTransform stable so the native gesture listeners survive drag transitions.
  const isDraggingRef = useRef(isDragging)
  useEffect(() => {
    isDraggingRef.current = isDragging
  }, [isDragging])

  const setTransform = useCallback(
    (newTransform: Transform | ((prev: Transform) => Transform)) => {
      if (typeof newTransform === 'function') {
        transformStateRef.current = newTransform(transformStateRef.current)
      } else {
        transformStateRef.current = newTransform
      }
      onChange(transformStateRef.current, isDraggingRef.current)
    },
    [onChange],
  )

  const zoomToPoint = useCallback(
    (
      newScaleAttempt: number,
      pointX: number,
      pointY: number,
      baseTransform?: Transform,
    ) => {
      const base = baseTransform || transformStateRef.current
      const clamped = clamp(newScaleAttempt, minZoom, maxZoom)
      setTransform(zoomAtPoint(base, clamped, pointX, pointY))
    },
    [minZoom, maxZoom, setTransform],
  )

  const applyWheel = useCallback(
    (params: {
      deltaX: number
      deltaY: number
      clientX: number
      clientY: number
      ctrlKey: boolean
      metaKey: boolean
      timeStamp: number
    }) => {
      cancelAnimationRef.current?.()
      const canvas = canvasRef.current
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      if (params.ctrlKey || params.metaKey) {
        const pointX = params.clientX - rect.left
        const pointY = params.clientY - rect.top
        const wheel = wheelRef.current
        const dt = params.timeStamp - wheel.lastTime
        wheel.lastTime = params.timeStamp
        const isPinch =
          params.ctrlKey && !wheel.ctrlHeld && !Number.isInteger(params.deltaY)
        const newScale = computeWheelScale(
          params.deltaY,
          dt,
          transformStateRef.current.scale,
          isPinch,
        )
        zoomToPoint(newScale, pointX, pointY)
      } else {
        setTransform((prev) => ({
          ...prev,
          x: prev.x - params.deltaX,
          y: prev.y - params.deltaY,
        }))
      }
    },
    [canvasRef, cancelAnimationRef, setTransform, zoomToPoint],
  )

  useEffect(() => {
    onChange(transformStateRef.current, false)
  }, [onChange])

  const attachGestureListeners = useCallback<AttachGestureListeners>(
    (target, translateClient, options) => {
      const t = translateClient ?? ((x, y) => ({ x, y }))
      const singleTouchPan = options?.singleTouchPan ?? true
      const controller = new AbortController()
      const { signal } = controller

      // Per-attachment gesture state, kept local so a gesture leaking past
      // detachment can't block wheel events on a different attachment site.
      let isInGesture = false
      let lastTouchCenter: { x: number; y: number } | null = null

      const doc = target.ownerDocument ?? (target as Document)
      const trackCtrl = (e: KeyboardEvent | PointerEvent) => {
        wheelRef.current.ctrlHeld = e.ctrlKey
      }
      for (const type of ['keydown', 'keyup', 'pointermove'] as const) {
        doc.addEventListener(type, trackCtrl, { signal, capture: true })
      }
      doc.defaultView?.addEventListener(
        'blur',
        () => {
          wheelRef.current.ctrlHeld = false
        },
        { signal },
      )

      const twoFingerGeometry = (touches: TouchList) => {
        const t1 = t(touches[0]!.clientX, touches[0]!.clientY)
        const t2 = t(touches[1]!.clientX, touches[1]!.clientY)
        return {
          distance: Math.hypot(t2.x - t1.x, t2.y - t1.y),
          centerX: (t1.x + t2.x) / 2,
          centerY: (t1.y + t2.y) / 2,
        }
      }

      target.addEventListener(
        'touchstart',
        (e) => {
          const te = e as TouchEvent
          if (te.touches.length !== 2) return
          const canvas = canvasRef.current
          if (!canvas) return
          const rect = canvas.getBoundingClientRect()
          const { centerX, centerY } = twoFingerGeometry(te.touches)
          lastTouchCenter = {
            x: centerX - rect.left,
            y: centerY - rect.top,
          }
        },
        { signal, capture: true, passive: true },
      )

      target.addEventListener(
        'gesturestart',
        (e) => {
          e.preventDefault()
          e.stopPropagation()
          isInGesture = true
          touchPanRef.current = null
          cancelAnimationRef.current?.()
          const ge = e as unknown as {
            scale: number
            clientX: number
            clientY: number
          }
          const translated = t(ge.clientX, ge.clientY)
          const canvas = canvasRef.current
          if (!canvas) return
          const rect = canvas.getBoundingClientRect()
          const centerPoint = lastTouchCenter || {
            x: translated.x - rect.left,
            y: translated.y - rect.top,
          }
          gestureRef.current = {
            startScale: ge.scale,
            startTransform: { ...transformStateRef.current },
            centerPoint,
          }
        },
        { signal },
      )

      target.addEventListener(
        'gesturechange',
        (e) => {
          e.preventDefault()
          e.stopPropagation()
          if (!gestureRef.current) return
          cancelAnimationRef.current?.()
          const ge = e as unknown as { scale: number }
          const scaleDelta = ge.scale / gestureRef.current.startScale
          const newScale = gestureRef.current.startTransform.scale * scaleDelta
          zoomToPoint(
            newScale,
            gestureRef.current.centerPoint.x,
            gestureRef.current.centerPoint.y,
            gestureRef.current.startTransform,
          )
        },
        { signal },
      )

      target.addEventListener(
        'gestureend',
        (e) => {
          e.preventDefault()
          e.stopPropagation()
          isInGesture = false
          gestureRef.current = null
          lastTouchCenter = null
        },
        { signal },
      )

      target.addEventListener(
        'wheel',
        (e) => {
          const we = e as WheelEvent
          if (isInGesture) return
          we.preventDefault()
          we.stopPropagation()
          const translated = t(we.clientX, we.clientY)
          applyWheel({
            deltaX: we.deltaX,
            deltaY: we.deltaY,
            clientX: translated.x,
            clientY: translated.y,
            ctrlKey: we.ctrlKey,
            metaKey: we.metaKey,
            timeStamp: we.timeStamp,
          })
        },
        { signal, passive: false },
      )

      target.addEventListener(
        'touchstart',
        (e) => {
          const te = e as TouchEvent
          if (isInGesture) return
          if (te.touches.length === 2) {
            te.preventDefault()
            cancelAnimationRef.current?.()
            touchPanRef.current = null
            const { distance, centerX, centerY } = twoFingerGeometry(te.touches)
            pinchRef.current = {
              lastDistance: distance,
              lastCenter: { x: centerX, y: centerY },
            }
          } else if (singleTouchPan && te.touches.length === 1) {
            const tt = t(te.touches[0]!.clientX, te.touches[0]!.clientY)
            touchPanRef.current = { lastX: tt.x, lastY: tt.y }
          }
        },
        { signal, passive: false },
      )

      target.addEventListener(
        'touchmove',
        (e) => {
          const te = e as TouchEvent
          if (isInGesture) return
          if (te.touches.length === 2 && pinchRef.current) {
            te.preventDefault()
            cancelAnimationRef.current?.()
            const canvas = canvasRef.current
            if (!canvas) return
            const { distance, centerX, centerY } = twoFingerGeometry(te.touches)
            const rect = canvas.getBoundingClientRect()
            setTransform(
              computePinchTransform(
                transformStateRef.current,
                distance,
                pinchRef.current.lastDistance,
                {
                  x: centerX - rect.left,
                  y: centerY - rect.top,
                },
                {
                  x: centerX - pinchRef.current.lastCenter.x,
                  y: centerY - pinchRef.current.lastCenter.y,
                },
                minZoom,
                maxZoom,
              ),
            )
            pinchRef.current.lastDistance = distance
            pinchRef.current.lastCenter = { x: centerX, y: centerY }
          } else if (
            singleTouchPan &&
            te.touches.length === 1 &&
            touchPanRef.current &&
            !pinchRef.current
          ) {
            te.preventDefault()
            cancelAnimationRef.current?.()
            const tt = t(te.touches[0]!.clientX, te.touches[0]!.clientY)
            const dx = tt.x - touchPanRef.current.lastX
            const dy = tt.y - touchPanRef.current.lastY
            setTransform((prev) => ({
              ...prev,
              x: prev.x + dx,
              y: prev.y + dy,
            }))
            touchPanRef.current.lastX = tt.x
            touchPanRef.current.lastY = tt.y
          }
        },
        { signal, passive: false },
      )

      target.addEventListener(
        'touchend',
        (e) => {
          const te = e as TouchEvent
          if (te.touches.length === 0) {
            pinchRef.current = null
            touchPanRef.current = null
          } else if (te.touches.length === 1 && !isInGesture) {
            pinchRef.current = null
            if (singleTouchPan) {
              const tt = t(te.touches[0]!.clientX, te.touches[0]!.clientY)
              touchPanRef.current = { lastX: tt.x, lastY: tt.y }
            }
          }
        },
        { signal },
      )

      target.addEventListener(
        'touchcancel',
        () => {
          pinchRef.current = null
          touchPanRef.current = null
        },
        { signal },
      )

      return () => controller.abort()
    },
    [
      canvasRef,
      cancelAnimationRef,
      applyWheel,
      zoomToPoint,
      setTransform,
      minZoom,
      maxZoom,
    ],
  )

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const controller = new AbortController()
    const { signal } = controller

    document.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault()
        }
      },
      { signal, passive: false, capture: true },
    )

    document.addEventListener('gesturestart', (e) => e.preventDefault(), {
      signal,
      capture: true,
    })
    document.addEventListener('gesturechange', (e) => e.preventDefault(), {
      signal,
      capture: true,
    })
    document.addEventListener('gestureend', (e) => e.preventDefault(), {
      signal,
      capture: true,
    })

    const detach = attachGestureListeners(canvas)

    return () => {
      controller.abort()
      detach()
    }
  }, [canvasRef, attachGestureListeners])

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
    [dragModeEnabled],
  )

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging) return

      const dx = e.clientX - dragStartRef.current.x
      const dy = e.clientY - dragStartRef.current.y

      setTransform((prev) => ({
        ...prev,
        x: dragStartRef.current.transformX + dx,
        y: dragStartRef.current.transformY + dy,
      }))
    },
    [isDragging, setTransform],
  )

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (isDragging) {
        setIsDragging(false)
        ;(e.target as HTMLElement).releasePointerCapture(e.pointerId)
      }
    },
    [isDragging],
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
