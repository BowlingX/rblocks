'use client'

import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { prefersReducedMotion } from '#utils/reduced-motion.js'

import styles from './segment-indicator.module.css'

interface Placement {
  segment: HTMLElement
  left: number
  width: number
}

interface Indicator extends Placement {
  slide: number
  fromX: number
  fromScale: number
}

function resized(prev: Indicator, next: Placement) {
  return prev.left === next.left && prev.width === next.width
    ? prev
    : { ...prev, left: next.left, width: next.width }
}

function slideFrom(prev: Indicator | null, next: Placement) {
  if (!prev) return { ...next, slide: 1, fromX: 0, fromScale: 1 }
  return {
    ...next,
    slide: prev.slide + 1,
    fromX: prev.left - next.left,
    fromScale: prev.width / next.width,
  }
}

function advance(prev: Indicator | null, next: Placement | null) {
  if (!next) return null
  return prev?.segment === next.segment
    ? resized(prev, next)
    : slideFrom(prev, next)
}

function slideTiming(element: HTMLElement) {
  const { transitionDuration, transitionTimingFunction } =
    getComputedStyle(element)
  return {
    duration: Number(transitionDuration.slice(0, -1)) * 1000,
    easing: transitionTimingFunction,
  }
}

function useSlide(indicator: Indicator | null) {
  const ref = useRef<HTMLDivElement>(null)
  const slide = indicator?.slide
  const fromX = indicator?.fromX ?? 0
  const fromScale = indicator?.fromScale ?? 1

  useLayoutEffect(() => {
    void slide
    const element = ref.current
    if (!element || (fromX === 0 && fromScale === 1)) return
    if (prefersReducedMotion()) return
    element.animate(
      [
        { transform: `translateX(${fromX}px) scaleX(${fromScale})` },
        { transform: 'none' },
      ],
      slideTiming(element),
    )
  }, [slide, fromX, fromScale])

  return ref
}

function measure(
  container: HTMLElement,
  activeSelector: string,
  segmentSelector: string | undefined,
): Placement | null {
  const active = container.querySelector<HTMLElement>(activeSelector)
  const segment = segmentSelector
    ? active?.closest<HTMLElement>(segmentSelector)
    : active
  return segment && segment.offsetWidth > 0
    ? { segment, left: segment.offsetLeft, width: segment.offsetWidth }
    : null
}

interface SegmentIndicatorProps {
  /** The positioned segment container. */
  containerRef: RefObject<HTMLElement | null>
  /** Selects the active segment, e.g. `[aria-current]`. */
  activeSelector: string
  /** Selects the segment around the active element. */
  segmentSelector?: string
  /** Changes with the active segment, placing the indicator before paint. */
  activeKey?: unknown
}

/** The background that slides to a segmented control's active segment. */
export function SegmentIndicator({
  containerRef,
  activeSelector,
  segmentSelector,
  activeKey,
}: SegmentIndicatorProps) {
  const [indicator, setIndicator] = useState<Indicator | null>(null)
  const slideRef = useSlide(indicator)

  const update = useCallback(() => {
    const container = containerRef.current
    if (!container) return
    const next = measure(container, activeSelector, segmentSelector)
    setIndicator((prev) => advance(prev, next))
  }, [containerRef, activeSelector, segmentSelector])

  useLayoutEffect(() => {
    void activeKey
    update()
  }, [update, activeKey])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const resizes = new ResizeObserver(update)
    resizes.observe(container)
    for (const segment of container.children) resizes.observe(segment)
    const attributes = new MutationObserver(update)
    attributes.observe(container, {
      subtree: true,
      attributeFilter: ['aria-current', 'data-checked'],
    })
    return () => {
      resizes.disconnect()
      attributes.disconnect()
    }
  }, [containerRef, update])

  const style = useMemo(
    () => indicator && { left: indicator.left, width: indicator.width },
    [indicator],
  )

  if (!style) return null
  return (
    <div
      ref={slideRef}
      className={styles['indicator']}
      aria-hidden="true"
      style={style}
    />
  )
}
