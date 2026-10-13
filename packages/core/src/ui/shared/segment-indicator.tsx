'use client'

import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'

import styles from './segment-indicator.module.css'

interface Position {
  left: number
  width: number
}

const samePosition = (a: Position | null, b: Position | null) =>
  a?.left === b?.left && a?.width === b?.width

/**
 * Where the active segment sits: the element `activeSelector` names, or the one around it matching
 * `segmentSelector`. Layout metrics, not `getBoundingClientRect`, so a popup scaling open does not
 * offset the indicator twice.
 */
function measure(
  container: HTMLElement,
  activeSelector: string,
  segmentSelector: string | undefined,
): Position | null {
  const active = container.querySelector<HTMLElement>(activeSelector)
  const segment = segmentSelector
    ? active?.closest<HTMLElement>(segmentSelector)
    : active
  return segment && segment.offsetWidth > 0
    ? { left: segment.offsetLeft, width: segment.offsetWidth }
    : null
}

interface SegmentIndicatorProps {
  /** The positioned segment container the indicator sits in. */
  containerRef: RefObject<HTMLElement | null>
  /** Selects the active segment, e.g. `[aria-current]`. */
  activeSelector: string
  /** Selects the segment around the active element, when the active element is inside it. */
  segmentSelector?: string
  /** Changes with the active segment, to place the indicator before paint; attribute changes are followed regardless. */
  activeKey?: unknown
}

/** The background that slides to a segmented control's active segment; it appears in place, then animates. */
export function SegmentIndicator({
  containerRef,
  activeSelector,
  segmentSelector,
  activeKey,
}: SegmentIndicatorProps) {
  const [position, setPosition] = useState<Position | null>(null)
  const [animated, setAnimated] = useState(false)

  const update = useCallback(() => {
    const container = containerRef.current
    if (!container) return
    const next = measure(container, activeSelector, segmentSelector)
    setPosition((prev) => (samePosition(prev, next) ? prev : next))
  }, [containerRef, activeSelector, segmentSelector])

  useLayoutEffect(() => {
    void activeKey
    update()
  }, [update, activeKey])

  useEffect(() => {
    if (!position || animated) return
    const frame = requestAnimationFrame(() => setAnimated(true))
    return () => cancelAnimationFrame(frame)
  }, [position, animated])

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
    () =>
      position && {
        left: position.left,
        width: position.width,
        transition: animated ? undefined : 'none',
      },
    [position, animated],
  )

  if (!style) return null
  return (
    <div className={styles['indicator']} aria-hidden="true" style={style} />
  )
}
