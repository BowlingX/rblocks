'use client'

import { type RefObject, useCallback, useMemo } from 'react'

import {
  type CameraFrame,
  type CanvasView,
  type InitialView,
  type RevealAlign,
  type ScreenRect,
  type Transform,
  type ViewportPadding,
  centerOnRect,
  clamp,
  fitBoxTransform,
  fitWidthTransform,
  nearestPan,
  resetViewTransform,
  resolveInsets,
  revealStartTransform,
  toCanvasBox,
  zoomAtPoint,
} from '../geometry.js'
import { usePointerAnchor } from './usePointerAnchor.js'

/** Marks the element inside the canvas content whose width `initialView="fit-width"` fits. */
const FIT_TARGET = '[data-canvas-fit]'

interface UseCanvasNavigationOptions {
  canvasRef: RefObject<HTMLDivElement | null>
  contentRef: RefObject<HTMLDivElement | null>
  viewportPaddingRef: RefObject<ViewportPadding | undefined>
  transformRef: RefObject<Transform>
  animateTransform: (target: Partial<Transform>, immediate?: boolean) => void
  minZoom: number
  maxZoom: number
  initialTransform: Transform
  initialView: InitialView | undefined
  centerX: boolean
  centerY: boolean
}

interface FitOptions {
  padding?: number
  immediate?: boolean
}

type MeasureFrame = () => CameraFrame | null

function boxOf({ canvasRect, camera }: CameraFrame, element: Element) {
  return toCanvasBox(element.getBoundingClientRect(), canvasRect, camera)
}

function useElementFraming(
  options: UseCanvasNavigationOptions,
  measure: MeasureFrame,
) {
  const { contentRef, animateTransform, minZoom, maxZoom } = options

  const animateToElement = useCallback(
    (
      element: HTMLElement,
      { scale, immediate = false }: FitOptions & { scale?: number } = {},
    ) => {
      const frame = measure()
      if (!frame) return
      const zoom = scale ? clamp(scale, minZoom, maxZoom) : frame.camera.scale
      const rect = element.getBoundingClientRect()
      animateTransform(centerOnRect(frame, rect, zoom), immediate)
    },
    [measure, minZoom, maxZoom, animateTransform],
  )

  const fitToElement = useCallback(
    (element: HTMLElement, { padding, immediate = false }: FitOptions = {}) => {
      const frame = measure()
      if (!frame) return
      const box = boxOf(frame, element)
      const bounds = { padding, minZoom, maxZoom }
      animateTransform(fitBoxTransform(frame, box, bounds), immediate)
    },
    [measure, minZoom, maxZoom, animateTransform],
  )

  const fitToContent = useCallback(
    (fitOptions: FitOptions = {}) => {
      if (contentRef.current) fitToElement(contentRef.current, fitOptions)
    },
    [contentRef, fitToElement],
  )

  return { animateToElement, fitToElement, fitToContent }
}

function useResetView(
  options: UseCanvasNavigationOptions,
  measure: MeasureFrame,
) {
  const { contentRef, animateTransform, initialTransform: base } = options
  const { initialView, minZoom, maxZoom, centerX, centerY } = options

  return useCallback(
    (immediate = false) => {
      const content = contentRef.current
      const frame = content && measure()
      if (!content || !frame) {
        animateTransform(base, immediate)
        return
      }
      const target = resetViewTransform({
        frame,
        initialView,
        base,
        content: boxOf(frame, content),
        fitTarget: boxOf(frame, content.querySelector(FIT_TARGET) ?? content),
        minZoom,
        maxZoom,
        centerX,
        centerY,
      })
      animateTransform(target, immediate)
    },
    [
      contentRef,
      measure,
      animateTransform,
      base,
      initialView,
      centerX,
      centerY,
      minZoom,
      maxZoom,
    ],
  )
}

function useMeasureView(
  options: UseCanvasNavigationOptions,
  measure: MeasureFrame,
) {
  const { contentRef, initialTransform, minZoom, maxZoom } = options

  return useCallback(
    (view: CanvasView) => {
      const content = contentRef.current
      const frame = content && measure()
      if (!content || !frame) return null
      const { canvasRect, insets, camera } = frame
      const contentBox = boxOf(frame, content)
      if (view === 'content') {
        return fitBoxTransform(frame, contentBox, { minZoom, maxZoom })
      }
      const target = toCanvasBox(view.rect, canvasRect, camera)
      const input = {
        canvasRect,
        insets,
        target,
        base: initialTransform,
        minZoom,
      }
      return view.align === 'width'
        ? fitWidthTransform(input)
        : revealStartTransform({ ...input, content: contentBox })
    },
    [contentRef, measure, initialTransform, minZoom, maxZoom],
  )
}

function useRevealRect(
  { animateTransform }: UseCanvasNavigationOptions,
  measure: MeasureFrame,
  measureView: (view: CanvasView) => Transform | null,
) {
  return useCallback(
    (rect: ScreenRect, { align = 'nearest' }: { align?: RevealAlign } = {}) => {
      const frame = measure()
      const target =
        align === 'nearest'
          ? frame && nearestPan(frame, rect)
          : measureView({ rect, align })
      if (target) animateTransform(target)
    },
    [measure, measureView, animateTransform],
  )
}

function useZoomSteps(options: UseCanvasNavigationOptions) {
  const { canvasRef, transformRef, animateTransform, minZoom, maxZoom } =
    options
  const pointerRef = usePointerAnchor(canvasRef)

  const zoomTo = useCallback(
    (scale: number, immediate = false) => {
      if (!canvasRef.current) return
      const canvasRect = canvasRef.current.getBoundingClientRect()
      const pointer = pointerRef.current
      animateTransform(
        zoomAtPoint(
          transformRef.current,
          clamp(scale, minZoom, maxZoom),
          pointer ? pointer.x - canvasRect.left : canvasRect.width / 2,
          pointer ? pointer.y - canvasRect.top : canvasRect.height / 2,
        ),
        immediate,
      )
    },
    [canvasRef, transformRef, pointerRef, minZoom, maxZoom, animateTransform],
  )

  const zoomIn = useCallback(
    () => zoomTo(transformRef.current.scale + 0.2),
    [zoomTo, transformRef],
  )

  const zoomOut = useCallback(
    () => zoomTo(transformRef.current.scale - 0.2),
    [zoomTo, transformRef],
  )

  return { zoomTo, zoomIn, zoomOut }
}

/** Camera moves the canvas exposes: pan/zoom to coordinates, elements or the content, centered in the safe area; zoom steps keep the point under the pointer in place. */
export function useCanvasNavigation(options: UseCanvasNavigationOptions) {
  const { canvasRef, viewportPaddingRef, transformRef, animateTransform } =
    options
  const { zoomTo, zoomIn, zoomOut } = useZoomSteps(options)

  const measure = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return null
    return {
      canvasRect: canvas.getBoundingClientRect(),
      insets: resolveInsets(viewportPaddingRef.current),
      camera: transformRef.current,
    }
  }, [canvasRef, viewportPaddingRef, transformRef])

  const animateTo = useCallback(
    (x: number, y: number, scale?: number, immediate = false) => {
      animateTransform(
        { x, y, scale: scale ?? transformRef.current.scale },
        immediate,
      )
    },
    [animateTransform, transformRef],
  )

  const getTransform = useCallback(() => transformRef.current, [transformRef])

  const { animateToElement, fitToElement, fitToContent } = useElementFraming(
    options,
    measure,
  )
  const resetView = useResetView(options, measure)
  const measureView = useMeasureView(options, measure)
  const revealRect = useRevealRect(options, measure, measureView)

  return useMemo(
    () => ({
      animateTo,
      getTransform,
      animateToElement,
      fitToElement,
      fitToContent,
      resetView,
      revealRect,
      measureView,
      zoomTo,
      zoomIn,
      zoomOut,
    }),
    [
      animateTo,
      getTransform,
      animateToElement,
      fitToElement,
      fitToContent,
      resetView,
      revealRect,
      measureView,
      zoomTo,
      zoomIn,
      zoomOut,
    ],
  )
}
