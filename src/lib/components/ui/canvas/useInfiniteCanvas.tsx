'use client'

import React, {
  useRef,
  useState,
  useCallback,
  useEffect,
  createContext,
  useContext,
  useImperativeHandle,
  forwardRef,
  useLayoutEffect,
} from 'react'
import clsx from 'clsx'

// ============================================================================
// Types
// ============================================================================

interface Transform {
  x: number
  y: number
  scale: number
}

export interface CanvasControls {
  dragModeEnabled: boolean
  isDragging: boolean
  setDragModeEnabled: (enabled: boolean) => void
  animateTo: (x: number, y: number, scale?: number, immediate?: boolean) => void
  animateToElement: (
    element: HTMLElement,
    options?: { scale?: number; padding?: number; immediate?: boolean },
  ) => void
  fitToElement: (
    element: HTMLElement,
    options?: { padding?: number; immediate?: boolean },
  ) => void
  getTransform: () => Transform
  resetView: (immediate?: boolean) => void
  zoomTo: (scale: number, immediate?: boolean) => void
}

export interface InfiniteCanvasRef extends CanvasControls {
  canvasElement: HTMLDivElement | null
  contentElement: HTMLDivElement | null
}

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
  showGrid?: boolean
  gridSize?: number
  gridColor?: string
}

// Safari-specific gesture event interface
interface SafariGestureEvent extends UIEvent {
  scale: number
  rotation: number
  clientX: number
  clientY: number
  preventDefault: () => void
}

// Extend Window for Safari gesture events
declare global {
  interface WindowEventMap {
    gesturestart: SafariGestureEvent
    gesturechange: SafariGestureEvent
    gestureend: SafariGestureEvent
  }
}

// ============================================================================
// Animation utilities
// ============================================================================

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

// ============================================================================
// Context
// ============================================================================

const CanvasContext = createContext<CanvasControls | null>(null)

export const useCanvasControls = (): CanvasControls => {
  const context = useContext(CanvasContext)
  if (!context) {
    throw new Error('useCanvasControls must be used within an InfiniteCanvas')
  }
  return context
}

// ============================================================================
// Main Component
// ============================================================================

const InfiniteCanvas = forwardRef<InfiniteCanvasRef, InfiniteCanvasProps>(
  (
    {
      children,
      minZoom = 0.1,
      maxZoom = 10,
      className,
      style,
      contentClassName,
      initialScale = 1,
      initialTranslateX = 0,
      initialTranslateY = 0,
      showGrid = false,
      gridSize = 20,
      gridColor = 'rgba(200, 200, 200, 0.3)',
    },
    ref,
  ) => {
    const canvasRef = useRef<HTMLDivElement>(null)
    const contentRef = useRef<HTMLDivElement>(null)
    const animationRef = useRef<number | null>(null)

    // Transform state
    const [transform, setTransform] = useState<Transform>({
      x: initialTranslateX,
      y: initialTranslateY,
      scale: initialScale,
    })

    // Use ref for transform to avoid stale closures in event handlers
    const transformRef = useRef(transform)
    transformRef.current = transform

    // Interaction state
    const [dragModeEnabled, setDragModeEnabled] = useState(false)
    const [isDragging, setIsDragging] = useState(false)

    // Refs for tracking during gestures
    const dragStartRef = useRef({ x: 0, y: 0, transformX: 0, transformY: 0 })
    const lastPinchDistanceRef = useRef<number | null>(null)

    // Safari gesture tracking
    const gestureStartScaleRef = useRef<number>(1)
    const gestureStartTransformRef = useRef<Transform | null>(null)

    // ========================================================================
    // Animation helper
    // ========================================================================

    const animateTransform = useCallback(
      (target: Partial<Transform>, immediate = false, duration = 300) => {
        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current)
        }

        if (immediate) {
          setTransform((prev) => ({ ...prev, ...target }))
          return
        }

        const startTime = performance.now()
        const startTransform = { ...transformRef.current }

        const animate = (currentTime: number) => {
          const elapsed = currentTime - startTime
          const progress = Math.min(elapsed / duration, 1)
          const eased = easeOutCubic(progress)

          setTransform({
            x:
              target.x !== undefined
                ? lerp(startTransform.x, target.x, eased)
                : startTransform.x,
            y:
              target.y !== undefined
                ? lerp(startTransform.y, target.y, eased)
                : startTransform.y,
            scale:
              target.scale !== undefined
                ? lerp(startTransform.scale, target.scale, eased)
                : startTransform.scale,
          })

          if (progress < 1) {
            animationRef.current = requestAnimationFrame(animate)
          }
        }

        animationRef.current = requestAnimationFrame(animate)
      },
      [],
    )

    // ========================================================================
    // Zoom at point (shared logic)
    // ========================================================================

    const zoomAtPoint = useCallback(
      (
        newScaleAttempt: number,
        pointX: number,
        pointY: number,
        baseTransform?: Transform,
      ) => {
        const current = baseTransform || transformRef.current
        const newScale = Math.max(minZoom, Math.min(maxZoom, newScaleAttempt))

        const scaleRatio = newScale / current.scale
        const newX = pointX - scaleRatio * (pointX - current.x)
        const newY = pointY - scaleRatio * (pointY - current.y)

        setTransform({ x: newX, y: newY, scale: newScale })
      },
      [minZoom, maxZoom],
    )

    // ========================================================================
    // Control methods
    // ========================================================================

    const getTransform = useCallback(() => transformRef.current, [])

    const animateTo = useCallback(
      (x: number, y: number, scale?: number, immediate = false) => {
        animateTransform(
          { x, y, scale: scale ?? transformRef.current.scale },
          immediate,
        )
      },
      [animateTransform],
    )

    const animateToElement = useCallback(
      (
        element: HTMLElement,
        options: { scale?: number; padding?: number; immediate?: boolean } = {},
      ) => {
        if (!canvasRef.current) return

        const { scale: targetScale, padding = 0, immediate = false } = options
        const canvasRect = canvasRef.current.getBoundingClientRect()
        const elementRect = element.getBoundingClientRect()
        const current = transformRef.current

        const elementX =
          (elementRect.left - canvasRect.left - current.x) / current.scale
        const elementY =
          (elementRect.top - canvasRect.top - current.y) / current.scale
        const elementWidth = elementRect.width / current.scale
        const elementHeight = elementRect.height / current.scale

        const elementCenterX = elementX + elementWidth / 2
        const elementCenterY = elementY + elementHeight / 2

        const newScale = targetScale
          ? Math.max(minZoom, Math.min(maxZoom, targetScale))
          : current.scale

        const viewportCenterX = (canvasRect.width - padding * 2) / 2 + padding
        const viewportCenterY = (canvasRect.height - padding * 2) / 2 + padding

        const newX = viewportCenterX - elementCenterX * newScale
        const newY = viewportCenterY - elementCenterY * newScale

        animateTransform({ x: newX, y: newY, scale: newScale }, immediate)
      },
      [minZoom, maxZoom, animateTransform],
    )

    const fitToElement = useCallback(
      (
        element: HTMLElement,
        options: { padding?: number; immediate?: boolean } = {},
      ) => {
        if (!canvasRef.current) return

        const { padding = 50, immediate = false } = options
        const canvasRect = canvasRef.current.getBoundingClientRect()
        const elementRect = element.getBoundingClientRect()
        const current = transformRef.current

        const elementWidth = elementRect.width / current.scale
        const elementHeight = elementRect.height / current.scale

        const availableWidth = canvasRect.width - padding * 2
        const availableHeight = canvasRect.height - padding * 2

        const scaleX = availableWidth / elementWidth
        const scaleY = availableHeight / elementHeight
        const newScale = Math.max(
          minZoom,
          Math.min(maxZoom, Math.min(scaleX, scaleY)),
        )

        animateToElement(element, { scale: newScale, padding, immediate })
      },
      [minZoom, maxZoom, animateToElement],
    )

    const resetView = useCallback(
      (immediate = false) => {
        animateTransform(
          { x: initialTranslateX, y: initialTranslateY, scale: initialScale },
          immediate,
        )
      },
      [animateTransform, initialTranslateX, initialTranslateY, initialScale],
    )

    const zoomTo = useCallback(
      (scale: number, immediate = false) => {
        if (!canvasRef.current) return

        const canvasRect = canvasRef.current.getBoundingClientRect()
        const centerX = canvasRect.width / 2
        const centerY = canvasRect.height / 2
        const current = transformRef.current

        const newScale = Math.max(minZoom, Math.min(maxZoom, scale))
        const scaleRatio = newScale / current.scale

        const newX = centerX - scaleRatio * (centerX - current.x)
        const newY = centerY - scaleRatio * (centerY - current.y)

        animateTransform({ x: newX, y: newY, scale: newScale }, immediate)
      },
      [minZoom, maxZoom, animateTransform],
    )

    // ========================================================================
    // Keyboard for drag mode
    // ========================================================================

    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.code === 'Space' && !e.repeat) {
          e.preventDefault()
          setDragModeEnabled(true)
        }
      }

      const handleKeyUp = (e: KeyboardEvent) => {
        if (e.code === 'Space') {
          setDragModeEnabled(false)
          setIsDragging(false)
        }
      }

      window.addEventListener('keydown', handleKeyDown)
      window.addEventListener('keyup', handleKeyUp)

      return () => {
        window.removeEventListener('keydown', handleKeyDown)
        window.removeEventListener('keyup', handleKeyUp)
      }
    }, [])

    // ========================================================================
    // CRITICAL: Prevent browser zoom BEFORE any events fire
    // ========================================================================

    useLayoutEffect(() => {
      // Prevent browser zoom from trackpad pinch and Cmd+scroll
      const preventZoom = (e: WheelEvent) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault()
        }
      }

      // Safari gesture events - must be prevented at document level
      const preventGesture = (e: Event) => {
        e.preventDefault()
      }

      // Use capture phase to intercept before bubbling
      document.addEventListener('wheel', preventZoom, {
        passive: false,
        capture: true,
      })
      document.addEventListener('gesturestart', preventGesture, {
        passive: false,
        capture: true,
      })
      document.addEventListener('gesturechange', preventGesture, {
        passive: false,
        capture: true,
      })
      document.addEventListener('gestureend', preventGesture, {
        passive: false,
        capture: true,
      })

      return () => {
        document.removeEventListener('wheel', preventZoom, { capture: true })
        document.removeEventListener('gesturestart', preventGesture, {
          capture: true,
        })
        document.removeEventListener('gesturechange', preventGesture, {
          capture: true,
        })
        document.removeEventListener('gestureend', preventGesture, {
          capture: true,
        })
      }
    }, [])

    // ========================================================================
    // All gesture/wheel handling via native events (not React synthetic)
    // ========================================================================

    useEffect(() => {
      const canvas = canvasRef.current
      if (!canvas) return

      // Track if we're in a gesture (Safari) to avoid double-handling
      let inGesture = false

      // Safari gesture events
      const handleGestureStart = (e: SafariGestureEvent) => {
        e.preventDefault()
        e.stopPropagation()
        inGesture = true
        gestureStartScaleRef.current = 1 // Safari reports relative scale starting at 1
        gestureStartTransformRef.current = { ...transformRef.current }
      }

      const handleGestureChange = (e: SafariGestureEvent) => {
        e.preventDefault()
        e.stopPropagation()

        if (!gestureStartTransformRef.current) return

        const rect = canvas.getBoundingClientRect()
        const pointX = e.clientX - rect.left
        const pointY = e.clientY - rect.top

        // e.scale is cumulative from gesture start (1 = no change)
        const newScale = gestureStartTransformRef.current.scale * e.scale

        zoomAtPoint(newScale, pointX, pointY, gestureStartTransformRef.current)
      }

      const handleGestureEnd = (e: SafariGestureEvent) => {
        e.preventDefault()
        e.stopPropagation()
        inGesture = false
        gestureStartScaleRef.current = 1
        gestureStartTransformRef.current = null
      }

      // Wheel event for pan + zoom (Chrome, Firefox, and Safari fallback)
      const handleWheel = (e: WheelEvent) => {
        // Skip if Safari is handling via gesture events
        if (inGesture) return

        e.preventDefault()
        e.stopPropagation()

        const rect = canvas.getBoundingClientRect()

        // Pinch-to-zoom on trackpad triggers ctrlKey in Chrome/Firefox
        // Also handle metaKey for Cmd+scroll zoom
        if (e.ctrlKey || e.metaKey) {
          const pointX = e.clientX - rect.left
          const pointY = e.clientY - rect.top

          // deltaY: negative = zoom in, positive = zoom out
          // Smaller multiplier = smoother zoom
          const zoomIntensity = 0.005
          const scaleDelta = -e.deltaY * zoomIntensity
          const newScale = transformRef.current.scale * (1 + scaleDelta)

          zoomAtPoint(newScale, pointX, pointY)
        } else {
          // Regular scroll = pan
          setTransform((prev) => ({
            ...prev,
            x: prev.x - e.deltaX,
            y: prev.y - e.deltaY,
          }))
        }
      }

      // Add listeners with passive: false to allow preventDefault
      canvas.addEventListener('wheel', handleWheel, { passive: false })
      canvas.addEventListener(
        'gesturestart',
        handleGestureStart as EventListener,
        { passive: false },
      )
      canvas.addEventListener(
        'gesturechange',
        handleGestureChange as EventListener,
        { passive: false },
      )
      canvas.addEventListener('gestureend', handleGestureEnd as EventListener, {
        passive: false,
      })

      return () => {
        canvas.removeEventListener('wheel', handleWheel)
        canvas.removeEventListener(
          'gesturestart',
          handleGestureStart as EventListener,
        )
        canvas.removeEventListener(
          'gesturechange',
          handleGestureChange as EventListener,
        )
        canvas.removeEventListener(
          'gestureend',
          handleGestureEnd as EventListener,
        )
      }
    }, [zoomAtPoint])

    // ========================================================================
    // Touch events for mobile pinch zoom
    // ========================================================================

    useEffect(() => {
      const canvas = canvasRef.current
      if (!canvas) return

      const handleTouchStart = (e: TouchEvent) => {
        if (e.touches.length === 2) {
          e.preventDefault()
          const touch1 = e.touches[0]
          const touch2 = e.touches[1]
          const distance = Math.hypot(
            touch2.clientX - touch1.clientX,
            touch2.clientY - touch1.clientY,
          )
          lastPinchDistanceRef.current = distance
          gestureStartTransformRef.current = { ...transformRef.current }
        }
      }

      const handleTouchMove = (e: TouchEvent) => {
        if (
          e.touches.length === 2 &&
          lastPinchDistanceRef.current !== null &&
          gestureStartTransformRef.current
        ) {
          e.preventDefault()

          const touch1 = e.touches[0]
          const touch2 = e.touches[1]
          const distance = Math.hypot(
            touch2.clientX - touch1.clientX,
            touch2.clientY - touch1.clientY,
          )
          const center = {
            x: (touch1.clientX + touch2.clientX) / 2,
            y: (touch1.clientY + touch2.clientY) / 2,
          }

          const rect = canvas.getBoundingClientRect()
          const pointX = center.x - rect.left
          const pointY = center.y - rect.top

          // Calculate scale relative to initial pinch distance
          const initialDistance = lastPinchDistanceRef.current
          const scaleFactor = distance / initialDistance
          const newScale = gestureStartTransformRef.current.scale * scaleFactor

          zoomAtPoint(
            newScale,
            pointX,
            pointY,
            gestureStartTransformRef.current,
          )

          // Update distance for next frame (for smoother continuous pinch)
          // Comment out next line if you want scale relative to initial only
          // lastPinchDistanceRef.current = distance
        }
      }

      const handleTouchEnd = () => {
        lastPinchDistanceRef.current = null
        gestureStartTransformRef.current = null
      }

      canvas.addEventListener('touchstart', handleTouchStart, {
        passive: false,
      })
      canvas.addEventListener('touchmove', handleTouchMove, { passive: false })
      canvas.addEventListener('touchend', handleTouchEnd)
      canvas.addEventListener('touchcancel', handleTouchEnd)

      return () => {
        canvas.removeEventListener('touchstart', handleTouchStart)
        canvas.removeEventListener('touchmove', handleTouchMove)
        canvas.removeEventListener('touchend', handleTouchEnd)
        canvas.removeEventListener('touchcancel', handleTouchEnd)
      }
    }, [zoomAtPoint])

    // ========================================================================
    // Pointer events for drag (these can stay as React events)
    // ========================================================================

    const handlePointerDown = useCallback(
      (e: React.PointerEvent) => {
        if (!dragModeEnabled || e.button !== 0) return

        e.preventDefault()
        setIsDragging(true)
        const current = transformRef.current
        dragStartRef.current = {
          x: e.clientX,
          y: e.clientY,
          transformX: current.x,
          transformY: current.y,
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
      [isDragging],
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

    // ========================================================================
    // Controls object
    // ========================================================================

    const controls: CanvasControls = {
      dragModeEnabled,
      isDragging,
      setDragModeEnabled,
      animateTo,
      animateToElement,
      fitToElement,
      getTransform,
      resetView,
      zoomTo,
    }

    useImperativeHandle(
      ref,
      () => ({
        ...controls,
        canvasElement: canvasRef.current,
        contentElement: contentRef.current,
      }),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [dragModeEnabled, isDragging],
    )

    // ========================================================================
    // Render
    // ========================================================================

    const gridBackground = showGrid
      ? {
          backgroundImage: `
            linear-gradient(${gridColor} 1px, transparent 1px),
            linear-gradient(90deg, ${gridColor} 1px, transparent 1px)
          `,
          backgroundSize: `${gridSize}px ${gridSize}px`,
        }
      : {}

    return (
      <CanvasContext.Provider value={controls}>
        <div
          ref={canvasRef}
          tabIndex={0}
          className={clsx(
            className,
            'fixed overflow-hidden focus-visible:outline-none',
          )}
          style={{
            cursor: dragModeEnabled
              ? isDragging
                ? 'grabbing'
                : 'grab'
              : 'default',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            userSelect: dragModeEnabled ? 'none' : 'auto',
            // Prevent touch actions that would trigger browser zoom/scroll
            touchAction: 'none',
            ...gridBackground,
            ...style,
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <div
            ref={contentRef}
            className={contentClassName}
            style={{
              transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
              transformOrigin: '0 0',
              pointerEvents: dragModeEnabled ? 'none' : 'auto',
              willChange: 'transform',
            }}
          >
            {children}
          </div>
        </div>
      </CanvasContext.Provider>
    )
  },
)

InfiniteCanvas.displayName = 'InfiniteCanvas'

// ============================================================================
// Layout Components
// ============================================================================

interface CanvasItemProps {
  children: React.ReactNode
  x?: number
  y?: number
  width?: number | string
  height?: number | string
  className?: string
  style?: React.CSSProperties
  id?: string
}

export const CanvasItem = ({
  children,
  x = 0,
  y = 0,
  width,
  height,
  className,
  style,
  id,
}: CanvasItemProps) => (
  <div
    id={id}
    className={clsx('absolute', className)}
    style={{ left: x, top: y, width, height, ...style }}
  >
    {children}
  </div>
)

export type CanvasLayoutType = 'free' | 'grid' | 'horizontal' | 'vertical'

interface CanvasLayoutProps {
  children: React.ReactNode
  layout: CanvasLayoutType
  x?: number
  y?: number
  gap?: number
  columns?: number
  itemWidth?: number
  itemHeight?: number
  className?: string
}

export const CanvasLayout = ({
  children,
  layout,
  x = 0,
  y = 0,
  gap = 20,
  columns = 3,
  itemWidth = 200,
  itemHeight = 200,
  className,
}: CanvasLayoutProps) => {
  const calculatePosition = (index: number) => {
    switch (layout) {
      case 'horizontal':
        return { x: index * (itemWidth + gap), y: 0 }
      case 'vertical':
        return { x: 0, y: index * (itemHeight + gap) }
      case 'grid':
        return {
          x: (index % columns) * (itemWidth + gap),
          y: Math.floor(index / columns) * (itemHeight + gap),
        }
      default:
        return { x: 0, y: 0 }
    }
  }

  return (
    <div className={clsx('absolute', className)} style={{ left: x, top: y }}>
      {React.Children.map(children, (child, index) => {
        if (!React.isValidElement(child)) return child
        if (layout === 'free') return child

        const pos = calculatePosition(index)
        return (
          <div
            className="absolute"
            style={{
              left: pos.x,
              top: pos.y,
              width: itemWidth,
              height: itemHeight,
            }}
          >
            {child}
          </div>
        )
      })}
    </div>
  )
}

export default InfiniteCanvas
