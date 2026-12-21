'use client'

import type React from 'react'
import {
  type Ref,
  createContext,
  use,
  useImperativeHandle,
  useMemo,
  useRef,
  useLayoutEffect,
} from 'react'

import { cx } from 'cva'

import type {
  InitialView,
  CanvasView,
  RevealAlign,
  ScreenRect,
  Transform,
  ViewportPadding,
} from './geometry.js'
import type { AttachGestureListeners } from './hooks/useCanvasGestures.js'

import {
  type UseCanvasMotionOptions,
  useCanvasMotion,
} from './hooks/useCanvasMotion.js'
import { useCanvasNavigation } from './hooks/useCanvasNavigation.js'
import { useInitialCanvasView } from './hooks/useInitialCanvasView.js'
import styles from './styles.module.css'

export interface CanvasControls {
  dragModeEnabled: boolean
  isDragging: boolean
  setDragModeEnabled: (enabled: boolean) => void
  animateTo: (x: number, y: number, scale?: number, immediate?: boolean) => void
  getTransform: () => Transform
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
  /** Where the camera would land for `view`, without moving it; null until the canvas mounts. */
  measureView: (view: CanvasView) => Transform | null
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

function centerAxes(center: InfiniteCanvasProps['center']) {
  const axis = center === true ? 'both' : center
  return {
    centerX: axis === 'both' || axis === 'horizontal',
    centerY: axis === 'both' || axis === 'vertical',
  }
}

type CanvasEngineOptions = UseCanvasMotionOptions &
  Pick<InfiniteCanvasProps, 'viewportPadding' | 'center' | 'initialView'>

function useControlsValue(
  motion: ReturnType<typeof useCanvasMotion>,
  navigation: ReturnType<typeof useCanvasNavigation>,
) {
  const { isDragging, dragModeEnabled, setDragMode, attachGestureListeners } =
    motion
  return useMemo<CanvasControls>(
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
}

function useCanvasEngine(
  ref: Ref<InfiniteCanvasRef> | undefined,
  {
    viewportPadding,
    center,
    initialView,
    ...motionOptions
  }: CanvasEngineOptions,
) {
  const viewportPaddingRef = useRef(viewportPadding)
  useLayoutEffect(() => {
    viewportPaddingRef.current = viewportPadding
  }, [viewportPadding])

  const canvasRef = useRef<HTMLDivElement>(null)
  const motion = useCanvasMotion(canvasRef, motionOptions)
  const { cameraRef, contentRef } = motion
  const { initialTransform, minZoom, maxZoom } = motionOptions
  const placement = {
    canvasRef,
    contentRef,
    viewportPaddingRef,
    initialView,
    initialTransform,
    ...centerAxes(center),
  }
  const navigation = useCanvasNavigation({
    ...placement,
    transformRef: motion.transformStateRef,
    animateTransform: motion.animateTransform,
    minZoom,
    maxZoom,
  })
  useInitialCanvasView({
    ...placement,
    setTransform: motion.setTransform,
    resetView: navigation.resetView,
  })

  const controls = useControlsValue(motion, navigation)
  useImperativeHandle(
    ref,
    () => ({
      ...controls,
      canvasElement: canvasRef.current,
      contentElement: contentRef.current,
    }),
    [controls, contentRef],
  )
  const pointerHandlers = {
    onPointerDown: motion.handlePointerDown,
    onPointerMove: motion.handlePointerMove,
    onPointerUp: motion.handlePointerUp,
    onPointerCancel: motion.handlePointerUp,
  }
  return { canvasRef, cameraRef, contentRef, controls, pointerHandlers }
}

function dragCursor(dragModeEnabled: boolean, isDragging: boolean) {
  if (!dragModeEnabled) return 'default'
  return isDragging ? 'grabbing' : 'grab'
}

const DRAG_MODE_CAMERA_STYLE: React.CSSProperties = { pointerEvents: 'none' }
const INTERACTIVE_CAMERA_STYLE: React.CSSProperties = { pointerEvents: 'auto' }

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
  ref,
  ...options
}: InfiniteCanvasProps) {
  const initialTransform = useMemo(
    () => ({ x: initialTranslateX, y: initialTranslateY, scale: initialScale }),
    [initialTranslateX, initialTranslateY, initialScale],
  )
  const { canvasRef, cameraRef, contentRef, controls, pointerHandlers } =
    useCanvasEngine(ref, { ...options, initialTransform, minZoom, maxZoom })
  const { dragModeEnabled, isDragging } = controls
  const rootStyle = useMemo<React.CSSProperties>(
    () => ({
      cursor: dragCursor(dragModeEnabled, isDragging),
      WebkitUserSelect: dragModeEnabled ? 'none' : 'auto',
      userSelect: dragModeEnabled ? 'none' : 'auto',
      ...style,
    }),
    [dragModeEnabled, isDragging, style],
  )

  return (
    <CanvasContext value={controls}>
      <div
        ref={canvasRef}
        data-testid="infinite-canvas-root"
        className={cx(className, styles['root'])}
        style={rootStyle}
        {...pointerHandlers}
      >
        <div
          data-testid="infinite-canvas-camera"
          ref={cameraRef}
          className={styles['camera']}
          style={
            dragModeEnabled ? DRAG_MODE_CAMERA_STYLE : INTERACTIVE_CAMERA_STYLE
          }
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
