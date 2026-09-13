'use client'

import { type RefObject, useCallback, useMemo } from 'react'

import {
  type Transform,
  type ViewportPadding,
  centeredTransform,
  clamp,
  getSafeArea,
  resolveInsets,
  toCanvasBox,
  zoomAtPoint,
} from '../geometry.js'

interface UseCanvasNavigationOptions {
  canvasRef: RefObject<HTMLDivElement | null>
  contentRef: RefObject<HTMLDivElement | null>
  viewportPaddingRef: RefObject<ViewportPadding | undefined>
  transformRef: RefObject<Transform>
  animateTransform: (target: Partial<Transform>, immediate?: boolean) => void
  minZoom: number
  maxZoom: number
  initialTransform: Transform
  centerX: boolean
  centerY: boolean
}

/** Camera moves the canvas exposes: pan/zoom to coordinates, elements or the content, centered in the safe area. */
export function useCanvasNavigation({
  canvasRef,
  contentRef,
  viewportPaddingRef,
  transformRef,
  animateTransform,
  minZoom,
  maxZoom,
  initialTransform,
  centerX,
  centerY,
}: UseCanvasNavigationOptions) {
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

  const resetView = useCallback(
    (immediate = false) => {
      if (!contentRef.current || !canvasRef.current) {
        animateTransform(initialTransform, immediate)
        return
      }

      const canvasRect = canvasRef.current.getBoundingClientRect()
      const contentRect = contentRef.current.getBoundingClientRect()
      animateTransform(
        centeredTransform({
          canvasRect,
          insets: resolveInsets(viewportPaddingRef.current),
          content: toCanvasBox(contentRect, canvasRect, transformRef.current),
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
      centerX,
      centerY,
    ],
  )

  const zoomTo = useCallback(
    (scale: number, immediate = false) => {
      if (!canvasRef.current) return

      const canvasRect = canvasRef.current.getBoundingClientRect()
      animateTransform(
        zoomAtPoint(
          transformRef.current,
          clamp(scale, minZoom, maxZoom),
          canvasRect.width / 2,
          canvasRect.height / 2,
        ),
        immediate,
      )
    },
    [canvasRef, transformRef, minZoom, maxZoom, animateTransform],
  )

  const fitToContent = useCallback(
    (options: { padding?: number; immediate?: boolean } = {}) => {
      if (contentRef.current) {
        fitToElement(contentRef.current, options)
      }
    },
    [contentRef, fitToElement],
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
      zoomTo,
      zoomIn,
      zoomOut,
    ],
  )
}
