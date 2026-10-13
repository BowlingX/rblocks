'use client'

import { type RefObject, useCallback, useMemo } from 'react'

import {
  type InitialView,
  type RevealAlign,
  type ScreenRect,
  type Transform,
  type ViewportPadding,
  centeredTransform,
  clamp,
  fitWidthTransform,
  getSafeArea,
  nearestDelta,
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

function measureFrame(
  canvas: HTMLElement,
  viewportPadding: ViewportPadding | undefined,
  camera: Transform,
) {
  const canvasRect = canvas.getBoundingClientRect()
  const insets = resolveInsets(viewportPadding)
  return {
    canvasRect,
    insets,
    camera,
    safeArea: getSafeArea(canvasRect, insets),
    boxOf: (rect: ScreenRect) => toCanvasBox(rect, canvasRect, camera),
  }
}

type CanvasFrame = ReturnType<typeof measureFrame>

type MeasureFrame = () => CanvasFrame | null

function centerOnRect(frame: CanvasFrame, rect: ScreenRect, scale: number) {
  const { insets, safeArea } = frame
  const box = frame.boxOf(rect)
  return {
    x: insets.left + safeArea.width / 2 - (box.x + box.width / 2) * scale,
    y: insets.top + safeArea.height / 2 - (box.y + box.height / 2) * scale,
    scale,
  }
}

function nearestPan(
  { canvasRect, insets, camera }: CanvasFrame,
  rect: ScreenRect,
) {
  const dx = nearestDelta(
    rect.left,
    rect.width,
    canvasRect.left + insets.left,
    canvasRect.right - insets.right,
  )
  const dy = nearestDelta(
    rect.top,
    rect.height,
    canvasRect.top + insets.top,
    canvasRect.bottom - insets.bottom,
  )
  return dx === 0 && dy === 0 ? null : { x: camera.x + dx, y: camera.y + dy }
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
    (
      element: HTMLElement,
      { padding = 50, immediate = false }: FitOptions = {},
    ) => {
      const frame = measure()
      if (!frame) return
      const { safeArea, camera } = frame
      const rect = element.getBoundingClientRect()
      const scaleX =
        (safeArea.width - padding * 2) / (rect.width / camera.scale)
      const scaleY =
        (safeArea.height - padding * 2) / (rect.height / camera.scale)
      const scale = clamp(Math.min(scaleX, scaleY), minZoom, maxZoom)
      animateToElement(element, { scale, padding, immediate })
    },
    [measure, minZoom, maxZoom, animateToElement],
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
  fitToContent: (options: FitOptions) => void,
) {
  const { contentRef, animateTransform, initialTransform: base } = options
  const { initialView, minZoom, centerX, centerY } = options

  return useCallback(
    (immediate = false) => {
      if (initialView === 'fit') {
        fitToContent({ immediate })
        return
      }
      const content = contentRef.current
      const frame = content && measure()
      if (!content || !frame) {
        animateTransform(base, immediate)
        return
      }
      const { canvasRect, insets } = frame
      const boxOf = (element: Element) =>
        frame.boxOf(element.getBoundingClientRect())
      animateTransform(
        initialView === 'fit-width'
          ? fitWidthTransform({
              canvasRect,
              insets,
              target: boxOf(content.querySelector(FIT_TARGET) ?? content),
              base,
              minZoom,
            })
          : centeredTransform({
              canvasRect,
              insets,
              content: boxOf(content),
              base,
              centerX,
              centerY,
            }),
        immediate,
      )
    },
    [
      contentRef,
      measure,
      animateTransform,
      base,
      initialView,
      fitToContent,
      centerX,
      centerY,
      minZoom,
    ],
  )
}

function useRevealRect(
  options: UseCanvasNavigationOptions,
  measure: MeasureFrame,
) {
  const { contentRef, animateTransform, initialTransform, minZoom } = options

  return useCallback(
    (rect: ScreenRect, { align = 'nearest' }: { align?: RevealAlign } = {}) => {
      const content = contentRef.current
      const frame = content && measure()
      if (!content || !frame) return
      const target =
        align === 'start'
          ? revealStartTransform({
              canvasRect: frame.canvasRect,
              insets: frame.insets,
              target: frame.boxOf(rect),
              content: frame.boxOf(content.getBoundingClientRect()),
              base: initialTransform,
              minZoom,
            })
          : nearestPan(frame, rect)
      if (target) animateTransform(target)
    },
    [contentRef, measure, animateTransform, initialTransform, minZoom],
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
    return measureFrame(
      canvas,
      viewportPaddingRef.current,
      transformRef.current,
    )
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
  const resetView = useResetView(options, measure, fitToContent)
  const revealRect = useRevealRect(options, measure)

  return useMemo(
    () => ({
      animateTo,
      getTransform,
      animateToElement,
      fitToElement,
      fitToContent,
      resetView,
      revealRect,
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
      zoomTo,
      zoomIn,
      zoomOut,
    ],
  )
}
