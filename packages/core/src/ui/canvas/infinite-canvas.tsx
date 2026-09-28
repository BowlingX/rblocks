'use client'

import type React from 'react'
import {
  type Ref,
  createContext,
  use,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useLayoutEffect,
} from 'react'

import { cx } from 'cva'

import type {
  InitialView,
  RevealAlign,
  ScreenRect,
  ViewportPadding,
} from './geometry.js'

import { useCameraTransform } from './hooks/useCameraTransform.js'
import { useCanvasAnimation } from './hooks/useCanvasAnimation.js'
import {
  type AttachGestureListeners,
  useCanvasGestures,
} from './hooks/useCanvasGestures.js'
import { useCanvasNavigation } from './hooks/useCanvasNavigation.js'
import { useInitialCanvasView } from './hooks/useInitialCanvasView.js'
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
  /** Brings a client rect into the safe area; `'nearest'` (the default) pans the shortest way at the current zoom. */
  revealRect: (rect: ScreenRect, options?: { align?: RevealAlign }) => void
  zoomTo: (scale: number, immediate?: boolean) => void
  zoomIn: () => void
  zoomOut: () => void
  attachGestureListeners: AttachGestureListeners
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
  /**
   * Asymmetric insets describing chrome that floats over the canvas (e.g. a
   * header or side panels). Centering, `resetView` and the fit helpers center
   * within the remaining safe area instead of the full viewport. Pass a
   * function to have it resolved live at call time.
   */
  viewportPadding?: ViewportPadding
  center?: boolean | 'horizontal' | 'vertical' | 'both'
  /**
   * `'fit'` zooms and centers the initial view so the whole content fits the
   * safe area (viewport minus `viewportPadding`); `'fit-width'` scales the
   * element marked `data-canvas-fit` (or the content) to the safe area's width,
   * never above 100%, with its top at the top. Both override `center` and
   * `initialScale`, and `resetView` returns to them.
   */
  initialView?: InitialView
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

const CanvasContext = createContext<CanvasControls | null>(null)

export const useCanvasControls = () => {
  const context = use(CanvasContext)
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
  const initialTransform = useMemo(
    () => ({ x: initialTranslateX, y: initialTranslateY, scale: initialScale }),
    [initialTranslateX, initialTranslateY, initialScale],
  )

  const viewportPaddingRef = useRef(viewportPadding)
  useLayoutEffect(() => {
    viewportPaddingRef.current = viewportPadding
  }, [viewportPadding])

  const canvasRef = useRef<HTMLDivElement>(null)
  const cancelAnimationRef = useRef<(() => void) | null>(null)

  const { cameraRef, contentRef, onGestureChange, toggleDragMode } =
    useCameraTransform({
      initialTransform,
      onTransformStart,
      onTransformEnd,
      onScaleChange,
    })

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

  const { animateTransform, cancelAnimation } = useCanvasAnimation({
    transformRef: transformStateRef,
    setTransform,
    reducedMotion,
  })

  useLayoutEffect(() => {
    cancelAnimationRef.current = cancelAnimation
  }, [cancelAnimation])

  const navigation = useCanvasNavigation({
    canvasRef,
    contentRef,
    viewportPaddingRef,
    transformRef: transformStateRef,
    animateTransform,
    minZoom,
    maxZoom,
    initialTransform,
    initialView,
    centerX,
    centerY,
  })

  useInitialCanvasView({
    canvasRef,
    contentRef,
    viewportPaddingRef,
    initialView,
    initialTransform,
    centerX,
    centerY,
    setTransform,
    resetView: navigation.resetView,
  })

  const setDragMode = useCallback(
    (enabled: boolean) => {
      // Cancel any running animation (e.g. scrollToRect) so it doesn't
      // interfere with drag mode or fire stale transformEnd callbacks.
      if (enabled) cancelAnimation()
      else setIsDragging(false)
      setDragModeEnabled(enabled)
      toggleDragMode(enabled)
    },
    [setDragModeEnabled, setIsDragging, cancelAnimation, toggleDragMode],
  )

  const controls: CanvasControls = useMemo(
    () => ({
      ...navigation,
      isDragging,
      dragModeEnabled,
      setDragModeEnabled: setDragMode,
      attachGestureListeners,
    }),
    [
      navigation,
      isDragging,
      dragModeEnabled,
      setDragMode,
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
    [controls, contentRef],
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
    <CanvasContext value={controls}>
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
    </CanvasContext>
  )
}

export { InfiniteCanvas }
