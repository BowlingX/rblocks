'use client'

import type React from 'react'
import {
  type Ref,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { cx } from 'cva'

import { useCanvasAnimation } from './hooks/useCanvasAnimation.js'
import { type Transform, useCanvasGestures } from './hooks/useCanvasGestures.js'
import styles from './styles.module.css'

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
  fitToContent: (options?: { padding?: number; immediate?: boolean }) => void
  resetView: (immediate?: boolean) => void
  zoomTo: (scale: number, immediate?: boolean) => void
  zoomIn: () => void
  zoomOut: () => void
  /**
   * Attach the canvas's gesture-capture suite (wheel, Safari gesture events,
   * touch pinch/pan) to a target, e.g. an iframe `contentDocument` so it
   * receives gestures while interactive. `translateClient` maps the target's
   * local viewport coordinates into the parent document's; defaults to
   * identity. Returns a cleanup function.
   */
  attachGestureListeners: (
    target: Document | HTMLElement,
    translateClient?: (
      clientX: number,
      clientY: number,
    ) => { x: number; y: number },
  ) => () => void
}

export interface InfiniteCanvasRef extends CanvasControls {
  canvasElement: HTMLDivElement | null
  contentElement: HTMLDivElement | null
}

export interface Insets {
  top?: number
  right?: number
  bottom?: number
  left?: number
}

function resolveInsets(viewportPadding: Insets | (() => Insets) | undefined) {
  const i =
    typeof viewportPadding === 'function'
      ? viewportPadding()
      : (viewportPadding ?? {})
  return {
    top: i.top ?? 0,
    right: i.right ?? 0,
    bottom: i.bottom ?? 0,
    left: i.left ?? 0,
  }
}

function clampOffset(centeredOffset: number, inset: number) {
  return inset > 0 ? Math.max(0, centeredOffset) : centeredOffset
}

function getSafeArea(
  canvasRect: DOMRect,
  insets: ReturnType<typeof resolveInsets>,
) {
  return {
    width: canvasRect.width - insets.left - insets.right,
    height: canvasRect.height - insets.top - insets.bottom,
  }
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
  /**
   * Asymmetric insets describing chrome that floats over the canvas (e.g. a
   * header or side panels). Centering, `resetView` and the fit helpers center
   * within the remaining safe area instead of the full viewport. Pass a
   * function to have it resolved live at call time.
   */
  viewportPadding?: Insets | (() => Insets)
  center?: boolean | 'horizontal' | 'vertical' | 'both'
  /**
   * `'fit'` zooms and centers the initial view so the whole content fits the
   * safe area (viewport minus `viewportPadding`), overriding `center` and
   * `initialScale`.
   */
  initialView?: 'fit'
  /**
   * Skip camera animations and jump straight to the target. Defaults to the
   * user's `prefers-reduced-motion` setting; pass `false` to always animate.
   */
  reducedMotion?: boolean
  onTransformStart?: () => void
  onTransformEnd?: () => void
  onScaleChange?: (scale: number) => void
  ref?: Ref<InfiniteCanvasRef>
}

const SETTLE_DEBOUNCE_MS = 150

const CanvasContext = createContext<CanvasControls | null>(null)

export const useCanvasControls = () => {
  const context = useContext(CanvasContext)
  if (!context) {
    throw new Error('useCanvasControls must be used within an InfiniteCanvas')
  }
  return context
}

/**
 * An **Infinite Canvas** component that supports zooming, panning, and dragging.
 */
function InfiniteCanvas({
  children,
  minZoom = 0.1,
  maxZoom = 10,
  className,
  style,
  contentClassName,
  initialScale = 1,
  initialTranslateX = 0,
  initialTranslateY = 0,
  viewportPadding,
  center,
  initialView,
  reducedMotion,
  onTransformEnd,
  onTransformStart,
  onScaleChange,
  ref,
}: InfiniteCanvasProps) {
  const centerAxis = center === true ? 'both' : center
  const centerX = centerAxis === 'both' || centerAxis === 'horizontal'
  const centerY = centerAxis === 'both' || centerAxis === 'vertical'

  const viewportPaddingRef = useRef(viewportPadding)
  viewportPaddingRef.current = viewportPadding

  const canvasRef = useRef<HTMLDivElement>(null)
  const cameraRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  const isTransformingRef = useRef(false)
  const transformEndTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const foldTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const dragModeEnabledRef = useRef(false)

  const cameraTransformRef = useRef({
    x: initialTranslateX,
    y: initialTranslateY,
    scale: initialScale,
  })
  const bakedScaleRef = useRef(1)

  const applyCamera = useCallback(() => {
    const camera = cameraRef.current
    if (!camera) return
    const { x, y, scale } = cameraTransformRef.current
    camera.style.transform = `translate(${x}px, ${y}px) scale(${scale / bakedScaleRef.current})`
  }, [])

  const foldBakedScale = useCallback(() => {
    const content = contentRef.current
    if (!content) return
    const { scale } = cameraTransformRef.current
    if (bakedScaleRef.current === scale) return
    bakedScaleRef.current = scale
    content.style.transform = `scale(${scale})`
    applyCamera()
  }, [applyCamera])

  const handleTransformStart = useCallback(() => {
    if (!isTransformingRef.current) {
      isTransformingRef.current = true
      onTransformStart?.()
    }
    if (transformEndTimeoutRef.current) {
      clearTimeout(transformEndTimeoutRef.current)
      transformEndTimeoutRef.current = null
    }
  }, [onTransformStart])

  const handleTransformEnd = useCallback(() => {
    if (transformEndTimeoutRef.current) {
      clearTimeout(transformEndTimeoutRef.current)
    }
    transformEndTimeoutRef.current = setTimeout(() => {
      isTransformingRef.current = false
      onTransformEnd?.()
      transformEndTimeoutRef.current = null
    }, SETTLE_DEBOUNCE_MS)
  }, [onTransformEnd])

  const onScaleChangeRef = useRef(onScaleChange)
  onScaleChangeRef.current = onScaleChange

  const scheduleFold = useCallback(() => {
    if (foldTimeoutRef.current) clearTimeout(foldTimeoutRef.current)
    foldTimeoutRef.current = setTimeout(() => {
      foldTimeoutRef.current = null
      foldBakedScale()
    }, SETTLE_DEBOUNCE_MS)
  }, [foldBakedScale])

  const onGestureChange = useCallback(
    (transform: Transform, isDragging: boolean) => {
      if (cameraRef.current) {
        cameraTransformRef.current = transform
        applyCamera()
        onScaleChangeRef.current?.(transform.scale)
        if (transform.scale !== bakedScaleRef.current) {
          scheduleFold()
        }
        // Skip debounced start/end during drag mode — setDragModeEnabled
        // already manages the transforming flag when drag mode toggles.
        if (!isDragging && !dragModeEnabledRef.current) {
          handleTransformStart()
          handleTransformEnd()
        }
      }
    },
    [applyCamera, scheduleFold, handleTransformEnd, handleTransformStart],
  )

  useEffect(() => {
    return () => {
      if (transformEndTimeoutRef.current) {
        clearTimeout(transformEndTimeoutRef.current)
      }
      if (foldTimeoutRef.current) {
        clearTimeout(foldTimeoutRef.current)
      }
    }
  }, [])

  const cancelAnimationRef = useRef<(() => void) | null>(null)

  const {
    transformStateRef,
    setTransform,
    attachGestureListeners,
    isDragging,
    setIsDragging,
    dragModeEnabled,
    setDragModeEnabled,
    handlePointerDown,
    handlePointerUp,
    handlePointerMove,
  } = useCanvasGestures({
    canvasRef,
    cancelAnimationRef,
    initialScale,
    onChange: onGestureChange,
    initialX: initialTranslateX,
    initialY: initialTranslateY,
    minZoom,
    maxZoom,
  })

  dragModeEnabledRef.current = dragModeEnabled

  const hasCenteredRef = useRef(false)
  useIsoLayoutEffect(() => {
    if (
      initialView === 'fit' ||
      (!centerX && !centerY) ||
      hasCenteredRef.current ||
      !canvasRef.current ||
      !contentRef.current
    )
      return
    hasCenteredRef.current = true
    const canvasRect = canvasRef.current.getBoundingClientRect()
    const contentRect = contentRef.current.getBoundingClientRect()
    const insets = resolveInsets(viewportPaddingRef.current)
    const { width: safeWidth, height: safeHeight } = getSafeArea(
      canvasRect,
      insets,
    )
    const offsetX = clampOffset(
      (safeWidth - contentRect.width * initialScale) / 2,
      insets.left,
    )
    const offsetY = clampOffset(
      (safeHeight - contentRect.height * initialScale) / 2,
      insets.top,
    )
    const x = centerX ? insets.left + offsetX : insets.left + initialTranslateX
    const y = centerY ? insets.top + offsetY : insets.top + initialTranslateY
    setTransform({ x, y, scale: initialScale })
  }, [
    centerX,
    centerY,
    initialScale,
    initialTranslateX,
    initialTranslateY,
    initialView,
    setTransform,
  ])

  const { animateTransform, cancelAnimation } = useCanvasAnimation({
    transformRef: transformStateRef,
    setTransform,
    reducedMotion,
  })

  useIsoLayoutEffect(() => {
    cancelAnimationRef.current = cancelAnimation
  }, [cancelAnimation])

  const animateTo = useCallback(
    (x: number, y: number, scale?: number, immediate = false) => {
      animateTransform(
        { x, y, scale: scale ?? transformStateRef.current.scale },
        immediate,
      )
    },
    [animateTransform, transformStateRef],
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
      const current = transformStateRef.current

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

      const insets = resolveInsets(viewportPaddingRef.current)
      const { width: safeWidth, height: safeHeight } = getSafeArea(
        canvasRect,
        insets,
      )
      const viewportCenterX =
        insets.left + (safeWidth - padding * 2) / 2 + padding
      const viewportCenterY =
        insets.top + (safeHeight - padding * 2) / 2 + padding

      const newX = viewportCenterX - elementCenterX * newScale
      const newY = viewportCenterY - elementCenterY * newScale

      animateTransform({ x: newX, y: newY, scale: newScale }, immediate)
    },
    [transformStateRef, minZoom, maxZoom, animateTransform],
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
      const current = transformStateRef.current

      const elementWidth = elementRect.width / current.scale
      const elementHeight = elementRect.height / current.scale

      const insets = resolveInsets(viewportPaddingRef.current)
      const { width: safeWidth, height: safeHeight } = getSafeArea(
        canvasRect,
        insets,
      )
      const availableWidth = safeWidth - padding * 2
      const availableHeight = safeHeight - padding * 2

      const scaleX = availableWidth / elementWidth
      const scaleY = availableHeight / elementHeight
      const newScale = Math.max(
        minZoom,
        Math.min(maxZoom, Math.min(scaleX, scaleY)),
      )

      animateToElement(element, { scale: newScale, padding, immediate })
    },
    [transformStateRef, minZoom, maxZoom, animateToElement],
  )

  const resetView = useCallback(
    (immediate = false) => {
      if (!contentRef.current || !canvasRef.current) {
        animateTransform(
          { x: initialTranslateX, y: initialTranslateY, scale: initialScale },
          immediate,
        )
        return
      }

      const canvasRect = canvasRef.current.getBoundingClientRect()
      const contentRect = contentRef.current.getBoundingClientRect()
      const current = transformStateRef.current
      const insets = resolveInsets(viewportPaddingRef.current)

      const contentW = contentRect.width / current.scale
      const contentH = contentRect.height / current.scale
      const originX =
        (contentRect.left - canvasRect.left - current.x) / current.scale
      const originY =
        (contentRect.top - canvasRect.top - current.y) / current.scale

      const { width: safeWidth, height: safeHeight } = getSafeArea(
        canvasRect,
        insets,
      )
      const offsetX = clampOffset(
        (safeWidth - contentW * initialScale) / 2,
        insets.left,
      )
      const offsetY = clampOffset(
        (safeHeight - contentH * initialScale) / 2,
        insets.top,
      )

      animateTransform(
        {
          x: centerX
            ? insets.left + offsetX - originX * initialScale
            : insets.left + initialTranslateX,
          y: centerY
            ? insets.top + offsetY - originY * initialScale
            : insets.top + initialTranslateY,
          scale: initialScale,
        },
        immediate,
      )
    },
    [
      centerX,
      centerY,
      animateTransform,
      transformStateRef,
      initialTranslateX,
      initialTranslateY,
      initialScale,
    ],
  )

  const zoomTo = useCallback(
    (scale: number, immediate = false) => {
      if (!canvasRef.current) return

      const canvasRect = canvasRef.current.getBoundingClientRect()
      const pivotX = canvasRect.width / 2
      const pivotY = canvasRect.height / 2
      const current = transformStateRef.current

      const newScale = Math.max(minZoom, Math.min(maxZoom, scale))
      const scaleRatio = newScale / current.scale

      const newX = pivotX - scaleRatio * (pivotX - current.x)
      const newY = pivotY - scaleRatio * (pivotY - current.y)

      animateTransform({ x: newX, y: newY, scale: newScale }, immediate)
    },
    [transformStateRef, minZoom, maxZoom, animateTransform],
  )

  const fitToContent = useCallback(
    (options: { padding?: number; immediate?: boolean } = {}) => {
      if (contentRef.current) {
        fitToElement(contentRef.current, options)
      }
    },
    [fitToElement],
  )

  useIsoLayoutEffect(() => {
    if (initialView !== 'fit' || hasCenteredRef.current) return
    if (!canvasRef.current || !contentRef.current) return
    hasCenteredRef.current = true
    fitToContent({ immediate: true })
  }, [initialView, fitToContent])

  const zoomIn = useCallback(() => {
    const newScale = transformStateRef.current.scale + 0.2
    zoomTo(newScale)
  }, [zoomTo, transformStateRef])

  const zoomOut = useCallback(() => {
    const newScale = transformStateRef.current.scale - 0.2
    zoomTo(newScale)
  }, [zoomTo, transformStateRef])

  const setDragMode = useCallback(
    (enabled: boolean) => {
      if (enabled) {
        // Cancel any running animation (e.g. scrollToRect) so it doesn't
        // interfere with drag mode or fire stale transformEnd callbacks.
        cancelAnimation()
        if (transformEndTimeoutRef.current) {
          clearTimeout(transformEndTimeoutRef.current)
          transformEndTimeoutRef.current = null
        }
        // Reset the internal guard so subsequent gesture changes (panning)
        // correctly fire onTransformStart after drag mode ends.
        isTransformingRef.current = false
      }
      setDragModeEnabled(enabled)
      if (enabled) {
        onTransformStart?.()
      } else {
        setIsDragging(false)
        isTransformingRef.current = false
        foldBakedScale()
        onTransformEnd?.()
      }
    },
    [
      setDragModeEnabled,
      setIsDragging,
      onTransformStart,
      onTransformEnd,
      cancelAnimation,
      foldBakedScale,
    ],
  )

  const controls: CanvasControls = useMemo(
    () => ({
      animateTo,
      isDragging,
      dragModeEnabled,
      setDragModeEnabled: setDragMode,
      animateToElement,
      fitToElement,
      fitToContent,
      resetView,
      zoomTo,
      zoomIn,
      zoomOut,
      attachGestureListeners,
    }),
    [
      animateTo,
      isDragging,
      dragModeEnabled,
      setDragMode,
      animateToElement,
      fitToElement,
      fitToContent,
      resetView,
      zoomTo,
      zoomIn,
      zoomOut,
      attachGestureListeners,
    ],
  )

  useImperativeHandle(
    ref,
    () => ({
      ...controls,
      canvasElement: canvasRef.current,
      contentElement: contentRef.current,
    }),
    [controls],
  )

  const rootStyle = useMemo<React.CSSProperties>(
    () => ({
      cursor: dragModeEnabled ? (isDragging ? 'grabbing' : 'grab') : 'default',
      WebkitUserSelect: dragModeEnabled ? 'none' : 'auto',
      userSelect: dragModeEnabled ? 'none' : 'auto',
      ...style,
    }),
    [dragModeEnabled, isDragging, style],
  )

  const cameraStyle = useMemo<React.CSSProperties>(
    () => ({
      pointerEvents: dragModeEnabled ? 'none' : 'auto',
    }),
    [dragModeEnabled],
  )

  return (
    <CanvasContext.Provider value={controls}>
      <div
        ref={canvasRef}
        data-testid="infinite-canvas-root"
        className={cx(className, styles['root'])}
        style={rootStyle}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div
          data-testid="infinite-canvas-camera"
          ref={cameraRef}
          className={styles['camera']}
          style={cameraStyle}
        >
          <div
            data-testid="infinite-canvas-content"
            ref={contentRef}
            className={cx(styles['content'], contentClassName)}
          >
            {children}
          </div>
        </div>
      </div>
    </CanvasContext.Provider>
  )
}

export { InfiniteCanvas }
