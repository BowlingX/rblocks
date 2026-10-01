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

/** Camera moves the canvas exposes: pan/zoom to coordinates, elements or the content, centered in the safe area; zoom steps keep the point under the pointer in place. */
export function useCanvasNavigation({
  canvasRef,
  contentRef,
  viewportPaddingRef,
  transformRef,
  animateTransform,
  minZoom,
  maxZoom,
  initialTransform,
  initialView,
  centerX,
  centerY,
}: UseCanvasNavigationOptions) {
  const pointerRef = usePointerAnchor(canvasRef)
  const animateTo = useCallback(
    (x: number, y: number, scale?: number, immediate = false) => {
      animateTransform(
        { x, y, scale: scale ?? transformRef.current.scale },
        immediate,
      )
    },
    [animateTransform, transformRef],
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

      const box = toCanvasBox(elementRect, canvasRect, current)
      const elementCenterX = box.x + box.width / 2
      const elementCenterY = box.y + box.height / 2

      const newScale = targetScale
        ? clamp(targetScale, minZoom, maxZoom)
        : current.scale

      const insets = resolveInsets(viewportPaddingRef.current)
      const safeArea = getSafeArea(canvasRect, insets)
      const viewportCenterX =
        insets.left + (safeArea.width - padding * 2) / 2 + padding
      const viewportCenterY =
        insets.top + (safeArea.height - padding * 2) / 2 + padding

      animateTransform(
        {
          x: viewportCenterX - elementCenterX * newScale,
          y: viewportCenterY - elementCenterY * newScale,
          scale: newScale,
        },
        immediate,
      )
    },
    [
      canvasRef,
      transformRef,
      viewportPaddingRef,
      minZoom,
      maxZoom,
      animateTransform,
    ],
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
      const safeArea = getSafeArea(
        canvasRect,
        resolveInsets(viewportPaddingRef.current),
      )

      const scaleX =
        (safeArea.width - padding * 2) / (elementRect.width / current.scale)
      const scaleY =
        (safeArea.height - padding * 2) / (elementRect.height / current.scale)
      const newScale = clamp(Math.min(scaleX, scaleY), minZoom, maxZoom)

      animateToElement(element, { scale: newScale, padding, immediate })
    },
    [
      canvasRef,
      transformRef,
      viewportPaddingRef,
      minZoom,
      maxZoom,
      animateToElement,
    ],
  )

  const fitToContent = useCallback(
    (options: { padding?: number; immediate?: boolean } = {}) => {
      if (contentRef.current) {
        fitToElement(contentRef.current, options)
      }
    },
    [contentRef, fitToElement],
  )

  const resetView = useCallback(
    (immediate = false) => {
      if (initialView === 'fit') {
        fitToContent({ immediate })
        return
      }
      const canvas = canvasRef.current
      const content = contentRef.current
      if (!canvas || !content) {
        animateTransform(initialTransform, immediate)
        return
      }

      const canvasRect = canvas.getBoundingClientRect()
      const insets = resolveInsets(viewportPaddingRef.current)
      const boxOf = (element: Element) =>
        toCanvasBox(
          element.getBoundingClientRect(),
          canvasRect,
          transformRef.current,
        )
      animateTransform(
        initialView === 'fit-width'
          ? fitWidthTransform({
              canvasRect,
              insets,
              target: boxOf(content.querySelector(FIT_TARGET) ?? content),
              base: initialTransform,
              minZoom,
            })
          : centeredTransform({
              canvasRect,
              insets,
              content: boxOf(content),
              base: initialTransform,
              centerX,
              centerY,
            }),
        immediate,
      )
    },
    [
      canvasRef,
      contentRef,
      transformRef,
      viewportPaddingRef,
      animateTransform,
      initialTransform,
      initialView,
      fitToContent,
      centerX,
      centerY,
      minZoom,
    ],
  )

  const revealRect = useCallback(
    (rect: ScreenRect, { align = 'nearest' }: { align?: RevealAlign } = {}) => {
      const canvas = canvasRef.current
      const content = contentRef.current
      if (!canvas || !content) return
      const bounds = canvas.getBoundingClientRect()
      const insets = resolveInsets(viewportPaddingRef.current)
      const camera = transformRef.current
      if (align === 'start') {
        animateTransform(
          revealStartTransform({
            canvasRect: bounds,
            insets,
            target: toCanvasBox(rect, bounds, camera),
            content: toCanvasBox(
              content.getBoundingClientRect(),
              bounds,
              camera,
            ),
            base: initialTransform,
            minZoom,
          }),
        )
        return
      }
      const dx = nearestDelta(
        rect.left,
        rect.width,
        bounds.left + insets.left,
        bounds.right - insets.right,
      )
      const dy = nearestDelta(
        rect.top,
        rect.height,
        bounds.top + insets.top,
        bounds.bottom - insets.bottom,
      )
      if (dx === 0 && dy === 0) return
      animateTransform({ x: camera.x + dx, y: camera.y + dy })
    },
    [
      canvasRef,
      contentRef,
      transformRef,
      viewportPaddingRef,
      animateTransform,
      initialTransform,
      minZoom,
    ],
  )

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

  return useMemo(
    () => ({
      animateTo,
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
