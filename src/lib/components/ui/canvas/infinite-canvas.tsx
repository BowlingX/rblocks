import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import { useGesture } from '@use-gesture/react'
import { useSpring, animated, useSpringRef } from '@react-spring/web'

interface InfiniteCanvasProps {
  children: React.ReactNode
  minZoom?: number
  maxZoom?: number
  className?: string
  style?: React.CSSProperties
  contentClassName?: string
  initialScale?: number
  initialTranslateX?: number
  initialTranslateY?: number
}

const InfiniteCanvas: React.FC<InfiniteCanvasProps> = ({
  children,
  minZoom = 0.1,
  maxZoom = 10,
  className,
  style,
  contentClassName,
  initialScale = 1,
  initialTranslateX = 0,
  initialTranslateY = 0,
}) => {
  const canvasRef = useRef<HTMLDivElement>(null)
  const isPanningRef = useRef<boolean>(false) // To manage cursor style during pan
  const [isSpacePressed, setIsSpacePressed] = useState(false)
  const sprintApi = useSpringRef()
  const animation = useSpring({
    ref: sprintApi,
    from: {
      x: initialTranslateX,
      y: initialTranslateY,
      scale: initialScale,
      dragX: 0,
      dragY: 0,
    },
  })

  useEffect(() => {
    const controller = new AbortController()
    // prevent page zoom in safari
    // see also https://use-gesture.netlify.app/docs/gestures/#about-the-pinch-gesture
    document.addEventListener('gesturestart', (e) => e.preventDefault(), {
      signal: controller.signal,
    })
    document.addEventListener('gesturechange', (e) => e.preventDefault(), {
      signal: controller.signal,
    })

    window.addEventListener(
      'keydown',
      (event: KeyboardEvent) => {
        if (event.code === 'Space' && !event.repeat) {
          setIsSpacePressed(true)
          event.preventDefault() // Prevent page scrolling when space is pressed
        }
      },
      { signal: controller.signal },
    )
    window.addEventListener(
      'keyup',
      (event: KeyboardEvent) => {
        if (event.code === 'Space') {
          setIsSpacePressed(false)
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
      const newScale = Math.max(minZoom, Math.min(maxZoom, newScaleAttempt))
      const prevScale = animation.scale.get()
      if (newScale === prevScale) {
        return
      }

      const scaleRatio = newScale / prevScale

      const newX = zoomCenterX - scaleRatio * (zoomCenterX - animation.x.get())
      const newY = zoomCenterY - scaleRatio * (zoomCenterY - animation.y.get())

      sprintApi.start({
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
        if (first || last) {
          isPanningRef.current = first
        }

        if (canvasRef.current) {
          if (first || last) {
            canvasRef.current.style.cursor = first ? 'grabbing' : 'grab'
          }
        }
        event.preventDefault()

        sprintApi.start({
          immediate: true,
          to: {
            x: animation.x.get() + mx - (animation.dragX.get() || 0),
            y: animation.y.get() + my - (animation.dragY.get() || 0),
            dragX: last ? 0 : mx,
            dragY: last ? 0 : my,
          },
        })
      },
      onWheel: ({ movement: [mx, my], event, first, last }) => {
        if (!canvasRef.current) {
          return
        }
        sprintApi.start({
          immediate: true,
          to: {
            x: animation.x.get() - mx - (animation.dragX.get() || 0),
            y: animation.y.get() - my - (animation.dragY.get() || 0),
            dragY: last ? 0 : my * -1,
            dragX: last ? 0 : mx * -1,
          },
        })
      },
      onPinch: ({ offset: [s], origin, first, memo }) => {
        if (!canvasRef.current) {
          return
        }

        const currentScale = memo || animation.scale.get()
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
      target: canvasRef,
      drag: {
        enabled: isSpacePressed,
        filterTaps: true,
        preventScroll: true,
        eventOptions: { passive: false },
        from: () => [animation.x.get(), animation.y.get()],
        pointer: {
          buttons: [1],
        },
      },
      wheel: {
        enabled: !isSpacePressed,
        from: () => [animation.x.get(), animation.y.get()],
      },
      pinch: {
        modifierKey: ['metaKey', 'ctrlKey'],
        scaleBounds: { min: minZoom, max: maxZoom }, // Can also set bounds here
      },
    },
  )

  return (
    <div
      ref={canvasRef}
      className={className}
      style={{
        overflow: 'hidden',
        cursor: isSpacePressed ? 'grab' : 'initial',
        border: '2px solid red',
        position: 'fixed',
        top: '0',
        left: '0',
        width: '100vw',
        height: '100vh',
        touchAction: 'none',
        userSelect: isSpacePressed ? 'none' : 'initial',
        ...style,
      }}
    >
      <animated.div
        className={contentClassName}
        style={{
          x: animation.x,
          y: animation.y,
          scale: animation.scale,
          pointerEvents: isSpacePressed ? 'none' : 'all',
          transformOrigin: '0 0',
        }}
      >
        {children}
      </animated.div>
    </div>
  )
}

export default InfiniteCanvas
