'use client'

import { RefObject, use, useMemo } from 'react'
import { SpringValue, SpringRef } from '@react-spring/web'
import { createContext, useCallback, useEffect, useState } from 'react'
import { useGesture } from '@use-gesture/react'

type CanvasContext = {
  springApi?: SpringRef
  minZoom: number
  maxZoom: number
  outerCanvas?: RefObject<HTMLElement>
  state?: {
    x: SpringValue<number>
    y: SpringValue<number>
    scale: SpringValue<number>
    dragX: SpringValue<number>
    dragY: SpringValue<number>
    currentWindow: SpringValue<number>
  }
}

export const CanvasContext = createContext<CanvasContext | null>(null)

export const useInfiniteCanvas = <T extends HTMLElement | null>({
  state,
  springApi,
  canvasRef,
  outerCanvas,
  minZoom = 0.1,
  maxZoom = 10,
  window = global.window,
}: {
  canvasRef: RefObject<T>
  maxZoom?: number
  minZoom?: number
  window?: Window | null
} & CanvasContext) => {
  const [dragModeEnabled, setDragModeEnabled] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    // to prevent page zoom in safari,
    // see also https://use-gesture.netlify.app/docs/gestures/#about-the-pinch-gesture
    window?.document.addEventListener(
      'gesturestart',
      (e) => e.preventDefault(),
      {
        signal: controller.signal,
      },
    )
    window?.document.addEventListener(
      'gesturechange',
      (e) => e.preventDefault(),
      {
        signal: controller.signal,
      },
    )

    window?.addEventListener(
      'keydown',
      (event: KeyboardEvent) => {
        event.preventDefault()
        if (event.code === 'Space' && !event.repeat) {
          if (outerCanvas?.current) {
            outerCanvas?.current?.focus({ preventScroll: true })
            // notify parent of keydown
            global.window.dispatchEvent(
              new KeyboardEvent('keydown', { code: 'Space', repeat: false }),
            )
            return
          }
          setDragModeEnabled(true)
        }
      },
      { signal: controller.signal },
    )
    window?.addEventListener(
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
  }, [window])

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
        },
      })
    },
    [minZoom, maxZoom],
  )

  useGesture(
    {
      onDrag: ({ movement: [mx, my], event, first, last }) => {
        if (!state || !springApi) {
          return
        }
        if (canvasRef.current) {
          if (first || last) {
            canvasRef.current.style.cursor = first ? 'grabbing' : 'grab'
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
      onWheel: ({ movement: [mx, my], event, first, last }) => {
        if (!canvasRef.current || !state || !springApi) {
          return
        }

        if (
          state.currentWindow?.get() &&
          state.currentWindow?.get() !== window?.location.href.length
        ) {
          springApi.start({
            immediate: true,
            to: {
              currentWindow: window?.location.href.length,
              dragY: 0,
              dragX: 0,
            },
          })
          return
        }

        springApi.start({
          immediate: true,
          to: {
            x: state.x.get() - mx - (state.dragX.get() || 0),
            y: state.y.get() - my - (state.dragY.get() || 0),
            dragY: last ? 0 : my * -1,
            dragX: last ? 0 : mx * -1,
            currentWindow: window?.location.href.length,
          },
        })
      },
      onPinch: ({ offset: [s], origin, first, memo }) => {
        if (!canvasRef.current || !state) {
          return
        }

        const currentScale = state.scale.get() || memo
        const pinchScaleFactor = s / currentScale // s is the new absolute scale from the gesture

        const newScaleAttempt = first ? s : currentScale * pinchScaleFactor

        const rect = canvasRef.current.getBoundingClientRect()
        const pinchCenterX = origin[0] - rect.left
        const pinchCenterY = origin[1] - rect.top

        updateZoom(newScaleAttempt, pinchCenterX, pinchCenterY)
        return currentScale
      },
    },
    {
      target: window!,
      drag: {
        enabled: dragModeEnabled,
        filterTaps: true,
        preventScroll: true,
        eventOptions: { passive: false },
        from: state ? () => [state.x.get(), state.y.get()] : undefined,
        pointer: {
          buttons: [1],
        },
      },
      wheel: {
        enabled: !dragModeEnabled,
        from: state ? () => [state.x.get(), state.y.get()] : undefined,
      },
      pinch: {
        from: state ? () => [state?.scale.get(), 0] : undefined,
        modifierKey: ['metaKey', 'ctrlKey'],
        scaleBounds: { min: minZoom, max: maxZoom }, // Can also set bounds here
      },
    },
  )
  return useMemo(() => ({ isSpacePressed: dragModeEnabled }), [dragModeEnabled])
}

export const useParentInfiniteCanvas = (
  options: Pick<
    Parameters<typeof useInfiniteCanvas>[0],
    'canvasRef' | 'window'
  >,
) => {
  const context = use(CanvasContext)

  if (!context) {
    throw new Error('Context missing')
  }

  return useInfiniteCanvas({
    ...context,
    ...options,
  })
}
