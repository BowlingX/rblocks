'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import {
  observeWindowOffset,
  observeWindowRect,
  type VirtualizerOptions,
  windowScroll,
} from '@tanstack/react-virtual'

export type ScrollTarget = HTMLElement | Window

export function isWindowTarget(target: ScrollTarget): target is Window {
  return target === (target as Window).window
}

export function findScrollParent(node: HTMLElement): ScrollTarget {
  let current: HTMLElement | null = node.parentElement
  while (current) {
    const { overflowY } = getComputedStyle(current)
    if (overflowY === 'auto' || overflowY === 'scroll') return current
    current = current.parentElement
  }
  return node.ownerDocument.defaultView ?? window
}

// Page scrolls fire on window, not the scrollingElement, so windows use the
// window observers; useFlushSync would commit synchronously mid-scroll.
export const WINDOW_TARGET_OPTIONS = {
  observeElementOffset: observeWindowOffset,
  observeElementRect: observeWindowRect,
  scrollToFn: windowScroll,
  useFlushSync: false,
} as unknown as Partial<VirtualizerOptions<HTMLElement, Element>>

function viewportOf(target: ScrollTarget) {
  return isWindowTarget(target)
    ? { width: target.innerWidth, height: target.innerHeight }
    : { width: target.offsetWidth, height: target.offsetHeight }
}

function observeLayoutPath(
  ro: ResizeObserver,
  container: HTMLElement,
  target: ScrollTarget,
) {
  for (let el: HTMLElement | null = container; el; el = el.parentElement) {
    ro.observe(el)
    if (el === target) return
  }
}

function scrollMarginFor(container: HTMLElement, target: ScrollTarget) {
  const cr = container.getBoundingClientRect()
  if (isWindowTarget(target)) return cr.top + target.scrollY
  const sr = target.getBoundingClientRect()
  return cr.top - sr.top + target.scrollTop
}

const NO_VIEWPORT = { width: 0, height: 0 }

export function useScrollTargetMargin(itemCount: number) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [scrollTarget, setScrollTarget] = useState<ScrollTarget | null>(null)
  const [scrollMargin, setScrollMargin] = useState(0)
  const [viewport, setViewport] = useState(NO_VIEWPORT)

  const handleContainerRef = useCallback((node: HTMLDivElement | null) => {
    containerRef.current = node
    if (!node) {
      setScrollTarget(null)
      return
    }
    const sp = findScrollParent(node)
    setScrollMargin(scrollMarginFor(node, sp))
    setViewport(viewportOf(sp))
    setScrollTarget(sp)
  }, [])

  const recomputeScrollMargin = useCallback(() => {
    const container = containerRef.current
    if (!container || !scrollTarget) return
    const next = scrollMarginFor(container, scrollTarget)
    setScrollMargin((prev) => (prev === next ? prev : next))
  }, [scrollTarget])

  useLayoutEffect(recomputeScrollMargin, [recomputeScrollMargin, itemCount])

  useEffect(() => {
    const container = containerRef.current
    if (!container || !scrollTarget) return
    const ro = new ResizeObserver(recomputeScrollMargin)
    observeLayoutPath(ro, container, scrollTarget)
    return () => ro.disconnect()
  }, [scrollTarget, recomputeScrollMargin])

  return { scrollTarget, scrollMargin, viewport, handleContainerRef }
}
