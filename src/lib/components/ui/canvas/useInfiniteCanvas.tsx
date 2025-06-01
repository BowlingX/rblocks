'use client'

import { RefObject, use, useMemo, useRef } from 'react'
import { SpringValue, SpringRef } from '@react-spring/web'
import { createContext, useCallback, useEffect, useState } from 'react'
import { useGesture } from '@use-gesture/react'
import { transformIframeCoordinatesToParent } from '@/lib/math/transform'

class GestureEvent extends Event {
  constructor(type: string, eventInitDict?: CustomEventInit) {
    super(type, eventInitDict)

    this.scale = eventInitDict.scale
    this.which = eventInitDict.which
    this.rotation = eventInitDict.rotation
    this.pageX = eventInitDict.pageX
    this.pageY = eventInitDict.pageY

    this.clientX = eventInitDict.clientX
    this.clientY = eventInitDict.clientY

    this.screenX = eventInitDict.screenX
    this.screenY = eventInitDict.screenY
  }
}

type CanvasContext = {
  springApi?: SpringRef
  minZoom: number
  maxZoom: number
  outerCanvas?: RefObject<HTMLElement | null>
  frameRef?: RefObject<HTMLElement | null>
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
  const pinchStartRef = useRef<{ offset: DOMPoint; matrix: DOMMatrix }>(null)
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
    (
      newScaleAttempt: number,
      zoomCenterX: number,
      zoomCenterY: number,
      smooth: boolean,
    ) => {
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
        immediate: !smooth,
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

        if (outerCanvas?.current && frameRef?.current) {
          if (first) {
            pinchStartRef.current = transformIframeCoordinatesToParent(
              frameRef.current,
              outerCanvas.current,
            )
          }
          if (!last) {
            const clientXY = pinchStartRef.current.matrix.transformPoint(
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
            })

            outerCanvas?.current?.dispatchEvent(outerEvent)

            if (outerEvent.defaultPrevented) {
              event.preventDefault()
            }
          }
          return
        }

        springApi.start({
          immediate: true,
          to: {
            x: state.x.get() - mx - (state.dragX.get() || 0),
            y: state.y.get() - my - (state.dragY.get() || 0),
            dragY: last ? 0 : my * -1,
            dragX: last ? 0 : mx * -1,
          },
        })
      },
      onPinch: ({ offset: [s], origin, event, first, memo }) => {
        if (!canvasRef.current || !state) {
          return
        }

        if (outerCanvas?.current && frameRef?.current) {
          if (first) {
            pinchStartRef.current = transformIframeCoordinatesToParent(
              frameRef.current,
              outerCanvas.current,
            )
          }

          const clientXY = pinchStartRef.current.matrix.transformPoint(
            new DOMPoint(event.clientX, event.clientY),
          )
          if (event.type !== 'wheel' && pinchStartRef.current) {
            const t = new GestureEvent(event.type, {
              cancelable: true,
              scale: event.scale,
              screenX: event.screenX,
              screenY: event.screenY,
              clientX: clientXY.x,
              clientY: clientXY.y,
              rotation: event.rotation,
              pageX: event.pageX,
              pageY: event.pageY,
              layerX: event.layerX,
              layerY: event.layerY,
              which: event.which,
            })
            outerCanvas?.current?.dispatchEvent(t)
            if (t.defaultPrevented) {
              event.preventDefault()
            }
          }
          if (event.type === 'wheel') {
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
            })

            outerCanvas?.current?.dispatchEvent(eventToDispatch)

            if (eventToDispatch.defaultPrevented) {
              event.preventDefault()
            }
          }
          return s
        }

        const rect = canvasRef.current.getBoundingClientRect()
        const pinchCenterX = origin[0] - rect.left
        const pinchCenterY = origin[1] - rect.top

        let next = memo || s

        updateZoom(next, pinchCenterX, pinchCenterY, false)

        return s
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
        from: () => [state?.scale.get() || 0, 0],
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
