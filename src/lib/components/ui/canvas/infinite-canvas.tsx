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

    // Transform state - use ref as source of truth for event handlers
    const transformRef = useRef<Transform>({
      x: initialTranslateX,
      y: initialTranslateY,
      scale: initialScale,
    })

    const setTransform = useCallback(
      (newTransform: Transform | ((prev: Transform) => Transform)) => {
        if (typeof newTransform === 'function') {
          transformRef.current = newTransform(transformRef.current)
        } else {
          transformRef.current = newTransform
        }

        // Update DOM directly without triggering React rerender
        if (contentRef.current) {
          const { x, y, scale } = transformRef.current
          contentRef.current.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
        }
      },
      [],
    )

    // Interaction state
    const [dragModeEnabled, setDragModeEnabled] = useState(false)
    const [isDragging, setIsDragging] = useState(false)

    // Refs for tracking during gestures
    const dragStartRef = useRef({ x: 0, y: 0, transformX: 0, transformY: 0 })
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
    // ========================================================================
    // Zoom at point helper
    // ========================================================================

    const zoomAtPoint = useCallback(
      (
        newScaleAttempt: number,
        pointX: number,
        pointY: number,
        baseTransform?: Transform,
      ) => {
        const base = baseTransform || transformRef.current
        const newScale = Math.max(minZoom, Math.min(maxZoom, newScaleAttempt))

        const scaleRatio = newScale / base.scale
        const newX = pointX - scaleRatio * (pointX - base.x)
        const newY = pointY - scaleRatio * (pointY - base.y)

        setTransform({ x: newX, y: newY, scale: newScale })
      },
      [minZoom, maxZoom, setTransform],
    )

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
      [setTransform],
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
    // All event listeners with AbortController
    // ========================================================================

    useEffect(() => {
      const canvas = canvasRef.current
      if (!canvas) return

      const controller = new AbortController()
      const { signal } = controller

      // ----- Keyboard for drag mode -----
      window.addEventListener(
        'keydown',
        (e) => {
          if (e.code === 'Space' && !e.repeat) {
            e.preventDefault()
            if (document.activeElement instanceof HTMLElement) {
              document.activeElement.blur()
            }
            setDragModeEnabled(true)
          }
        },
        { signal },
      )

      window.addEventListener(
        'keyup',
        (e) => {
          if (e.code === 'Space') {
            setDragModeEnabled(false)
            setIsDragging(false)
          }
        },
        { signal },
      )

      // ----- Prevent browser zoom at document level -----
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

      let isInGesture = false

      // Track the center point of the most recent touch gesture for Safari
      let lastTouchCenter: { x: number; y: number } | null = null

      canvas.addEventListener(
        'touchstart',
        (e) => {
          if (e.touches.length === 2) {
            const rect = canvas.getBoundingClientRect()
            const t1 = e.touches[0]
            const t2 = e.touches[1]
            const centerX = (t1.clientX + t2.clientX) / 2
            const centerY = (t1.clientY + t2.clientY) / 2
            lastTouchCenter = {
              x: centerX - rect.left,
              y: centerY - rect.top,
            }
          }
        },
        { signal, capture: true },
      )

      // ----- Safari gesture events on canvas -----
      canvas.addEventListener(
        'gesturestart',
        (e) => {
          e.preventDefault()
          e.stopPropagation()
          isInGesture = true
          touchPanRef.current = null // Cancel any touch pan

          const ge = e as unknown as {
            scale: number
            clientX: number
            clientY: number
          }

          // Use the touch center if available, otherwise fall back to gesture event coords
          const rect = canvas.getBoundingClientRect()
          const centerPoint = lastTouchCenter || {
            x: ge.clientX - rect.left,
            y: ge.clientY - rect.top,
          }

          gestureRef.current = {
            startScale: ge.scale,
            startTransform: { ...transformRef.current },
            centerPoint,
          }
        },
        { signal },
      )

      canvas.addEventListener(
        'gesturechange',
        (e) => {
          e.preventDefault()
          e.stopPropagation()

          if (!gestureRef.current) return

          const ge = e as unknown as {
            scale: number
            clientX: number
            clientY: number
          }

          const scaleDelta = ge.scale / gestureRef.current.startScale
          const newScale = gestureRef.current.startTransform.scale * scaleDelta

          // Use the stored center point from gesture start
          zoomAtPoint(
            newScale,
            gestureRef.current.centerPoint.x,
            gestureRef.current.centerPoint.y,
            gestureRef.current.startTransform,
          )
        },
        { signal },
      )

      canvas.addEventListener(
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

      // ----- Wheel: pan + zoom -----
      canvas.addEventListener(
        'wheel',
        (e) => {
          if (isInGesture) return

          e.preventDefault()
          e.stopPropagation()

          const rect = canvas.getBoundingClientRect()

          if (e.ctrlKey || e.metaKey) {
            const pointX = e.clientX - rect.left
            const pointY = e.clientY - rect.top
            const zoomIntensity = 0.01
            const scaleDelta = 1 - e.deltaY * zoomIntensity
            const newScale = transformRef.current.scale * scaleDelta

            zoomAtPoint(newScale, pointX, pointY)
          } else {
            setTransform((prev) => ({
              ...prev,
              x: prev.x - e.deltaX,
              y: prev.y - e.deltaY,
            }))
          }
        },
        { signal, passive: false },
      )

      canvas.addEventListener(
        'touchstart',
        (e) => {
          // Skip pinch setup if Safari gesture is handling it
          if (e.touches.length === 2 && !isInGesture) {
            e.preventDefault()
            touchPanRef.current = null

            const t1 = e.touches[0]
            const t2 = e.touches[1]
            const distance = Math.hypot(
              t2.clientX - t1.clientX,
              t2.clientY - t1.clientY,
            )
            const centerX = (t1.clientX + t2.clientX) / 2
            const centerY = (t1.clientY + t2.clientY) / 2

            pinchRef.current = {
              lastDistance: distance,
              lastCenter: { x: centerX, y: centerY },
            }
          } else if (e.touches.length === 1 && !isInGesture) {
            const touch = e.touches[0]
            touchPanRef.current = {
              lastX: touch.clientX,
              lastY: touch.clientY,
            }
          }
        },
        { signal, passive: false },
      )

      canvas.addEventListener(
        'touchmove',
        (e) => {
          // Skip touch pinch if Safari gesture is handling zoom
          if (e.touches.length === 2 && pinchRef.current && !isInGesture) {
            e.preventDefault()

            const t1 = e.touches[0]
            const t2 = e.touches[1]
            const currentDistance = Math.hypot(
              t2.clientX - t1.clientX,
              t2.clientY - t1.clientY,
            )
            const currentCenterX = (t1.clientX + t2.clientX) / 2
            const currentCenterY = (t1.clientY + t2.clientY) / 2

            const rect = canvas.getBoundingClientRect()
            const current = transformRef.current

            const centerInCanvas = {
              x: currentCenterX - rect.left,
              y: currentCenterY - rect.top,
            }

            const panX = currentCenterX - pinchRef.current.lastCenter.x
            const panY = currentCenterY - pinchRef.current.lastCenter.y

            const scaleRatio = currentDistance / pinchRef.current.lastDistance
            const newScale = Math.max(
              minZoom,
              Math.min(maxZoom, current.scale * scaleRatio),
            )
            const actualScaleRatio = newScale / current.scale

            const newX =
              centerInCanvas.x -
              actualScaleRatio * (centerInCanvas.x - current.x) +
              panX
            const newY =
              centerInCanvas.y -
              actualScaleRatio * (centerInCanvas.y - current.y) +
              panY

            setTransform({ x: newX, y: newY, scale: newScale })

            pinchRef.current.lastDistance = currentDistance
            pinchRef.current.lastCenter = {
              x: currentCenterX,
              y: currentCenterY,
            }
          } else if (
            e.touches.length === 1 &&
            touchPanRef.current &&
            !pinchRef.current &&
            !isInGesture
          ) {
            e.preventDefault()

            const touch = e.touches[0]
            const dx = touch.clientX - touchPanRef.current.lastX
            const dy = touch.clientY - touchPanRef.current.lastY

            setTransform((prev) => ({
              ...prev,
              x: prev.x + dx,
              y: prev.y + dy,
            }))

            touchPanRef.current.lastX = touch.clientX
            touchPanRef.current.lastY = touch.clientY
          }
        },
        { signal, passive: false },
      )

      canvas.addEventListener(
        'touchend',
        (e) => {
          if (e.touches.length === 0) {
            pinchRef.current = null
            touchPanRef.current = null
          } else if (e.touches.length === 1 && !isInGesture) {
            pinchRef.current = null
            const touch = e.touches[0]
            touchPanRef.current = {
              lastX: touch.clientX,
              lastY: touch.clientY,
            }
          }
        },
        { signal },
      )

      canvas.addEventListener(
        'touchcancel',
        () => {
          pinchRef.current = null
          touchPanRef.current = null
        },
        { signal },
      )
      return () => controller.abort()
    }, [zoomAtPoint, setTransform, minZoom, maxZoom])

    // ========================================================================
    // Pointer events for drag (Space + mouse)
    // ========================================================================

    const handlePointerDown = useCallback(
      (e: React.PointerEvent) => {
        if (!dragModeEnabled || e.button !== 0) return

        e.preventDefault()
        setIsDragging(true)
        dragStartRef.current = {
          x: e.clientX,
          y: e.clientY,
          transformX: transformRef.current.x,
          transformY: transformRef.current.y,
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

    // ========================================================================
    // Controls object & ref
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

    // Set initial transform on mount
    useEffect(() => {
      if (contentRef.current) {
        const { x, y, scale } = transformRef.current
        contentRef.current.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
      }
    }, [])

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
              transformOrigin: '0 0',
              pointerEvents: dragModeEnabled ? 'none' : 'auto',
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
