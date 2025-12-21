'use client'

import { RefObject, useEffect, useMemo } from 'react'
import { SpringValue, SpringRef } from '@react-spring/web'
import { useCallback, useState } from 'react'
import { useGesture } from '@use-gesture/react'

interface CanvasOptions<T> {
  state?: {
    x: SpringValue<number>
    y: SpringValue<number>
    scale: SpringValue<number>
    dragX: SpringValue<number>
    dragY: SpringValue<number>
  }
  springApi?: SpringRef
  canvasRef: RefObject<T>
  maxZoom?: number
  minZoom?: number
}

export const useInfiniteCanvas = <T extends HTMLElement | null>({
  state,
  springApi,
  canvasRef,
  minZoom = 0.1,
  maxZoom = 10,
}: CanvasOptions<T>) => {
  const [dragModeEnabled, setDragModeEnabled] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    // to prevent page zoom in safari,
    // see also https://use-gesture.netlify.app/docs/gestures/#about-the-pinch-gesture
    window.document.addEventListener(
      'gesturestart',
      (e) => e.preventDefault(),
      {
        signal: controller.signal,
      },
    )
    window.document.addEventListener(
      'gesturechange',
      (e) => e.preventDefault(),
      {
        signal: controller.signal,
      },
    )

    window.addEventListener(
      'keydown',
      (event: KeyboardEvent) => {
        if (event.code === 'Space' && !event.repeat) {
          event.preventDefault()
          setDragModeEnabled(true)
        }
      },
      { signal: controller.signal },
    )
    window.addEventListener(
      'keyup',
      (event: KeyboardEvent) => {
        if (event.code === 'Space') {
          setDragModeEnabled(false)
        }
      },
      { signal: controller.signal },
    )
    return () => {
      controller.abort()
    }
  }, [])

  const updateZoom = useCallback(
    (newScaleAttempt: number, zoomCenterX: number, zoomCenterY: number) => {
      if (!state || !springApi) {
        return
      }
      const newScale = Math.max(minZoom, Math.min(maxZoom, newScaleAttempt))
      const prevScale = state.scale.get()
      if (newScale === prevScale) {
        return
      }

      const scaleRatio = newScale / prevScale

      const newX = zoomCenterX - scaleRatio * (zoomCenterX - state.x.get())
      const newY = zoomCenterY - scaleRatio * (zoomCenterY - state.y.get())

      springApi.start({
        immediate: true,
        to: {
          scale: newScale,
          x: newX,
          y: newY,
          dragY: 0,
          dragX: 0,
        },
      })
    },
    [minZoom, maxZoom, springApi, state],
  )

  useGesture(
    {
      onDrag: ({ movement: [mx, my], event, first, last }) => {
        if (!state || !springApi) {
          return
        }
        if (canvasRef.current) {
          if (first || last) {
            setIsDragging(first)
          }
        }
        event.preventDefault()

        springApi.start({
          immediate: true,
          to: {
            x: state.x.get() + mx - (state.dragX.get() || 0),
            y: state.y.get() + my - (state.dragY.get() || 0),
            dragX: last ? 0 : mx,
            dragY: last ? 0 : my,
          },
        })
      },
      onWheel: ({ movement: [mx, my], last, ctrlKey, metaKey }) => {
        if (!canvasRef.current || !state || !springApi) {
          return
        }

        if (metaKey || ctrlKey) {
          return
        }

        const nextTo = {
          x: state.x.get() - mx - (state.dragX.get() || 0),
          y: state.y.get() - my - (state.dragY.get() || 0),
          dragY: last ? 0 : my * -1,
          dragX: last ? 0 : mx * -1,
        }

        springApi.start({
          immediate: true,
          to: nextTo,
        })
      },
      onPinch: ({ offset: [scale], origin, event, memo }) => {
        if (!canvasRef.current || !state) {
          return scale
        }

        const rect = event.isTrusted
          ? canvasRef.current.getBoundingClientRect()
          : null
        const pinchCenterX = origin[0] - (rect?.left || 0)
        const pinchCenterY = origin[1] - (rect?.top || 0)

        const next = memo || scale

        updateZoom(next, pinchCenterX, pinchCenterY)

        return scale
      },
    },
    {
      target: canvasRef,
      drag: {
        enabled: dragModeEnabled,
        filterTaps: true,
        preventScroll: true,
        eventOptions: { passive: false },
        from: () => [state?.x.get() || 0, state?.y.get() || 0],
        pointer: {
          buttons: [1],
        },
      },
      wheel: {
        eventOptions: { passive: false },
        enabled: !dragModeEnabled,
        from: () => [state?.x.get() || 0, state?.y.get() || 0],
      },
      pinch: {
        eventOptions: { passive: false },
        from: () => {
          return [state?.scale.get() || 0, 0]
        },
        modifierKey: ['metaKey', 'ctrlKey'],
        scaleBounds: { min: minZoom, max: maxZoom }, // Can also set bounds here
      },
    },
  )
  return useMemo(
    () => ({
      dragModeEnabled,
      isDragging,
      setDragModeEnabled,
    }),
    [dragModeEnabled, isDragging, setDragModeEnabled],
  )
}
