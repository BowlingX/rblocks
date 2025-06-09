'use client'

import { RefObject, use, useMemo, useRef } from 'react'
import { SpringValue, SpringRef } from '@react-spring/web'
import { createContext, useCallback, useEffect, useState } from 'react'
import { useGesture } from '@use-gesture/react'
import { getDomMatrix } from '@/lib/math/transform'
import { ProxiedWebkitGestureEvent } from '@/lib/components/ui/canvas/events'

type CanvasContext = {
  springApi?: SpringRef
  minZoom: number
  maxZoom: number
  transformedRef?: RefObject<HTMLElement | null>
  outerCanvas?: RefObject<HTMLElement | null>
  frameRef?: RefObject<HTMLElement | null>
  state?: {
    x: SpringValue<number>
    y: SpringValue<number>
    scale: SpringValue<number>
    dragX: SpringValue<number>
    dragY: SpringValue<number>
  }
}

export const CanvasContext = createContext<CanvasContext | null>(null)

export const useInfiniteCanvas = <T extends HTMLElement | null>({
  state,
  springApi,
  canvasRef,
  outerCanvas,
  transformedRef,
  frameRef,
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
  const [isDragging, setIsDragging] = useState(false)
  const pinchStartMatrixRef = useRef<DOMMatrix>(null)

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
        if (event.code === 'Space' && !event.repeat) {
          event.preventDefault()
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
  }, [window, outerCanvas])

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
      onWheel: ({
        movement: [mx, my],
        event,
        first,
        last,
        ctrlKey,
        metaKey,
      }) => {
        if (!canvasRef.current || !state || !springApi) {
          return
        }

        if (metaKey || ctrlKey) {
          return
        }

        if (
          outerCanvas?.current &&
          frameRef?.current &&
          transformedRef?.current
        ) {
          if (first) {
            pinchStartMatrixRef.current = getDomMatrix(transformedRef.current)
          }
          if (!last) {
            // transform to parent coordinate system
            const clientXY = pinchStartMatrixRef.current!.transformPoint(
              new DOMPoint(event.clientX, event.clientY),
            )

            const outerEvent = new WheelEvent(event.type, {
              cancelable: true,
              deltaMode: event.deltaMode,
              deltaX: event.deltaX,
              deltaY: event.deltaY,
              deltaZ: event.deltaZ,
              clientX: clientXY.x,
              clientY: clientXY.y,
              shiftKey: event.shiftKey,
              altKey: event.altKey,
              metaKey: event.metaKey,
              ctrlKey: event.ctrlKey,
              screenY: event.screenY,
              screenX: event.screenX,
              view: window,
            })

            outerCanvas?.current?.dispatchEvent(outerEvent)

            if (outerEvent.defaultPrevented) {
              event.preventDefault()
            }
          }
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
      onPinch: ({ offset: [scale], origin, event, first, memo }) => {
        if (!canvasRef.current || !state) {
          return scale
        }

        if (
          outerCanvas?.current &&
          frameRef?.current &&
          'clientX' in event &&
          transformedRef?.current
        ) {
          if (first) {
            pinchStartMatrixRef.current = getDomMatrix(transformedRef.current)
          }
          // transform to parent coordinate system
          const clientXY = pinchStartMatrixRef.current!.transformPoint(
            new DOMPoint(event.clientX, event.clientY),
          )

          if (event.type !== 'wheel' && pinchStartMatrixRef.current) {
            const thisEvent = event as unknown as ProxiedWebkitGestureEvent
            const proxiedGestureEvent = new ProxiedWebkitGestureEvent(
              event.type,
              {
                cancelable: true,
                scale: thisEvent.scale,
                screenX: thisEvent.screenX,
                screenY: thisEvent.screenY,
                clientX: clientXY.x,
                clientY: clientXY.y,
                shiftKey: thisEvent.shiftKey,
                altKey: thisEvent.altKey,
                metaKey: thisEvent.metaKey,
                ctrlKey: thisEvent.ctrlKey,
                rotation: thisEvent.rotation,
                pageX: thisEvent.pageX,
                pageY: thisEvent.pageY,
                view: window,
              },
            )
            outerCanvas?.current?.dispatchEvent(proxiedGestureEvent)
            if (proxiedGestureEvent.defaultPrevented) {
              event.preventDefault()
            }
          }
          if (
            event.type === 'wheel' &&
            event instanceof (window as unknown as typeof global).WheelEvent
          ) {
            const eventToDispatch = new WheelEvent(event.type, {
              cancelable: true,
              deltaMode: event.deltaMode,
              deltaX: event.deltaX,
              deltaY: event.deltaY,
              deltaZ: event.deltaZ,
              clientX: clientXY.x,
              clientY: clientXY.y,
              shiftKey: event.shiftKey,
              altKey: event.altKey,
              metaKey: event.metaKey,
              ctrlKey: event.ctrlKey,
              screenY: event.screenY,
              screenX: event.screenX,
              view: window,
            })

            outerCanvas?.current?.dispatchEvent(eventToDispatch)

            if (eventToDispatch.defaultPrevented) {
              event.preventDefault()
            }
          }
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

export const useParentInfiniteCanvas = (
  options: Pick<
    Parameters<typeof useInfiniteCanvas>[0],
    'canvasRef' | 'window' | 'frameRef'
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
