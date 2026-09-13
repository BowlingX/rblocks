'use client'

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'

import type { InfiniteCanvasRef } from '@rblocks/core/ui/canvas'

import {
  type Size,
  useContainerSize,
} from '@rblocks/core/internal/ui/shared/use-container-size.js'
import { useContentHeight } from '@rblocks/core/internal/ui/shared/use-content-height.js'
import { isEqual } from 'es-toolkit'

import { useHostLink, useHostSignals } from '../bridge/host-provider.js'
import {
  INITIAL_VISIBLE_FRACTION,
  type SizeReport,
  TOOLBAR_HEIGHT,
  inlinePlacement,
  sizeReport,
  stateReport,
} from './inline-size.js'

function placeInline(
  canvas: InfiniteCanvasRef | null,
  size: Size,
  contentHeight: number,
  toolbarHeight: number,
  visibleFraction: number,
  immediate = false,
) {
  const { x, y, scale } = inlinePlacement(
    size,
    contentHeight,
    toolbarHeight,
    visibleFraction,
  )
  canvas?.animateTo(x, y, scale, immediate)
}

function useReportInlineSize(
  width: number,
  contentHeight: number | null,
  ready: boolean,
  toolbarHeight: number,
) {
  const { reportSize } = useHostLink()
  const lastRef = useRef<SizeReport>(null)
  useEffect(() => {
    const next = sizeReport(width, contentHeight, ready, { toolbarHeight })
    if (!next) {
      // A state box owns the frame while the canvas is gone; forget what it was sized to.
      lastRef.current = null
      return
    }
    if (isEqual(lastRef.current, next)) return
    lastRef.current = next
    reportSize({ width, height: next.height })
  }, [reportSize, width, contentHeight, ready, toolbarHeight])
}

export function useReportStateSize() {
  const { reportSize } = useHostLink()
  const { hostContext } = useHostSignals()
  const fullscreen = hostContext.displayMode === 'fullscreen'
  return useCallback(
    (element: HTMLElement | null) => {
      if (fullscreen || !element) return
      let last: SizeReport | null = null
      const observer = new ResizeObserver(() => {
        // State messages may have a variable height
        const width = window.innerWidth
        const next = stateReport(width, element.getBoundingClientRect().bottom)
        if (isEqual(last, next)) return
        last = next
        reportSize({ width, height: next.height })
      })
      observer.observe(element)
      return () => observer.disconnect()
    },
    [reportSize, fullscreen],
  )
}

/** Fullscreen is host-sized, but a host that resizes only on a report still has to be told. */
export function useReportFullscreenSize() {
  const { reportSize } = useHostLink()
  useEffect(() => {
    const controller = new AbortController()
    const report = () =>
      reportSize({ width: window.innerWidth, height: window.innerHeight })
    report()
    window.addEventListener('resize', report, { signal: controller.signal })
    return () => controller.abort()
  }, [reportSize])
}

interface Layout {
  size: Size | null
  contentHeight: number | null
  toolbarHeight: number
}

/** Places the camera from the latest layout without re-creating the callbacks that use it. */
function usePlacement(
  canvasRef: RefObject<InfiniteCanvasRef | null>,
  layout: Layout,
) {
  const layoutRef = useRef(layout)
  useEffect(() => {
    layoutRef.current = layout
  })
  return useCallback(
    (fraction: number, immediate = false) => {
      const { size, contentHeight, toolbarHeight } = layoutRef.current
      if (!size || contentHeight === null) return
      placeInline(
        canvasRef.current,
        size,
        contentHeight,
        toolbarHeight,
        fraction,
        immediate,
      )
    },
    [canvasRef],
  )
}

function useInlineLayout() {
  const rootRef = useRef<HTMLDivElement>(null)
  const topbarRef = useRef<HTMLElement>(null)
  const size = useContainerSize(rootRef)
  const toolbarHeight = useContainerSize(topbarRef)?.height ?? TOOLBAR_HEIGHT
  const [contentRef, contentHeight] = useContentHeight()
  return { rootRef, topbarRef, contentRef, size, toolbarHeight, contentHeight }
}

/** Drag mode routes pointer and wheel events past the page to the canvas, so the root sees every camera move. */
function useInteracted(rootRef: RefObject<HTMLElement | null>) {
  const interactedRef = useRef(false)
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const controller = new AbortController()
    const { signal } = controller
    const mark = () => {
      interactedRef.current = true
    }
    root.addEventListener('pointerdown', mark, { signal })
    root.addEventListener('wheel', mark, { passive: true, signal })
    return () => controller.abort()
  }, [rootRef])
  return interactedRef
}

/** Automatic placement follows layout changes only until the user moves the camera. */
function useInlineCamera(
  canvasRef: RefObject<InfiniteCanvasRef | null>,
  rootRef: RefObject<HTMLElement | null>,
  layout: Layout,
  ready: boolean,
) {
  const place = usePlacement(canvasRef, layout)
  const interactedRef = useInteracted(rootRef)
  const { size, contentHeight, toolbarHeight } = layout
  useEffect(() => {
    canvasRef.current?.setDragModeEnabled(true)
  }, [canvasRef])
  useEffect(() => {
    if (ready && !interactedRef.current) place(INITIAL_VISIBLE_FRACTION, true)
  }, [ready, size, contentHeight, toolbarHeight, place, interactedRef])
  const reset = useCallback(() => place(INITIAL_VISIBLE_FRACTION), [place])
  const fit = useCallback(() => place(1), [place])
  return { reset, fit }
}

export function useInlineCanvas(
  canvasRef: RefObject<InfiniteCanvasRef | null>,
) {
  const layout = useInlineLayout()
  const [ready, setReady] = useState(false)
  useReportInlineSize(
    layout.size?.width ?? 0,
    layout.contentHeight,
    ready,
    layout.toolbarHeight,
  )
  const camera = useInlineCamera(canvasRef, layout.rootRef, layout, ready)
  return { ...layout, ...camera, setReady }
}
