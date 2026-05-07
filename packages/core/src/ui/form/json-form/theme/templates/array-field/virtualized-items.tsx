'use client'

import {
  type CSSProperties,
  type ReactElement,
  type Ref,
  type RefObject,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { type Virtualizer, useVirtualizer } from '@tanstack/react-virtual'

import styles from './styles.module.css'

export type ArrayVirtualizer = Virtualizer<HTMLElement, Element>

const ITEM_HEIGHT = 44
const UNION_ITEM_HEIGHT = 96
const OVERSCAN = 2

function findScrollParent(node: HTMLElement): HTMLElement {
  let current: HTMLElement | null = node.parentElement
  while (current) {
    const { overflowY } = getComputedStyle(current)
    if (overflowY === 'auto' || overflowY === 'scroll') return current
    current = current.parentElement
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.body
}

interface VirtualizedRowProps {
  index: number
  start: number
  isFirst: boolean
  isDragging: boolean
  measureRef: Ref<HTMLDivElement>
  children: ReactElement
}

function VirtualizedRow({
  index,
  start,
  isFirst,
  isDragging,
  measureRef,
  children,
}: VirtualizedRowProps) {
  const style = useMemo(
    () => ({ ['--virtual-start']: `${start}px` }) as CSSProperties,
    [start],
  )
  return (
    <div
      ref={measureRef}
      data-index={index}
      data-first={isFirst || undefined}
      data-dragging={isDragging || undefined}
      className={styles['itemOuter']}
      style={style}
    >
      {children}
    </div>
  )
}

interface ComputeRenderedSlotsArgs {
  /** True once the scroll-parent ref has been attached (state is set). */
  hasScrollElement: boolean
  /** True when the scroll-parent has a measurable height (real browser). */
  hasLayout: boolean
  virtualItems: { index: number; start: number }[]
  scrollMargin: number
  activeId: string | null
  itemIds: string[]
  itemCount: number
  estimateSize: () => number
}

function pinActiveItem(
  result: Map<number, number>,
  activeId: string | null,
  itemIds: string[],
  estimateSize: () => number,
) {
  if (!activeId) return
  const activeIndex = itemIds.indexOf(activeId)
  if (activeIndex === -1) return
  // The drag overlay needs the active item's DOM, so force-render it
  // even if it has scrolled outside the virtualizer's window.
  if (!result.has(activeIndex)) {
    result.set(activeIndex, activeIndex * estimateSize())
  }
}

function computeRenderedSlots({
  hasScrollElement,
  hasLayout,
  virtualItems,
  scrollMargin,
  activeId,
  itemIds,
  itemCount,
  estimateSize,
}: ComputeRenderedSlotsArgs): Map<number, number> {
  const result = new Map<number, number>()
  if (!hasScrollElement) {
    pinActiveItem(result, activeId, itemIds, estimateSize)
    return result
  }
  if (!hasLayout) {
    const size = estimateSize()
    for (let i = 0; i < itemCount; i++) result.set(i, i * size)
    return result
  }
  for (const v of virtualItems) {
    result.set(v.index, v.start - scrollMargin)
  }
  pinActiveItem(result, activeId, itemIds, estimateSize)
  return result
}

interface VirtualizedSortableItemsProps {
  items: ReactElement[]
  isUnion: boolean
  activeId: string | null
  virtualizerRef?: RefObject<ArrayVirtualizer | null>
}

export function VirtualizedSortableItems({
  items,
  isUnion,
  activeId,
  virtualizerRef,
}: VirtualizedSortableItemsProps) {
  const itemIds = useMemo(() => items.map((item) => item.key ?? ''), [items])
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [scrollElement, setScrollElement] = useState<HTMLElement | null>(null)
  const [scrollMargin, setScrollMargin] = useState(0)

  const handleContainerRef = useCallback((node: HTMLDivElement | null) => {
    containerRef.current = node
    if (!node) {
      setScrollElement(null)
      return
    }
    const sp = findScrollParent(node)
    const cr = node.getBoundingClientRect()
    const sr = sp.getBoundingClientRect()
    setScrollMargin(cr.top - sr.top + sp.scrollTop)
    setScrollElement(sp)
  }, [])

  const estimateSize = useCallback(
    () => (isUnion ? UNION_ITEM_HEIGHT : ITEM_HEIGHT),
    [isUnion],
  )

  const getItemKey = useCallback(
    (index: number) => itemIds[index] ?? String(index),
    [itemIds],
  )

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollElement,
    estimateSize,
    overscan: OVERSCAN,
    getItemKey,
    scrollMargin,
  })

  useImperativeHandle(virtualizerRef, () => virtualizer)

  const recomputeScrollMargin = useCallback(() => {
    const container = containerRef.current
    if (!container || !scrollElement) return
    const cr = container.getBoundingClientRect()
    const sr = scrollElement.getBoundingClientRect()
    const next = cr.top - sr.top + scrollElement.scrollTop
    setScrollMargin((prev) => (prev === next ? prev : next))
  }, [scrollElement])

  useLayoutEffect(() => {
    recomputeScrollMargin()
  })

  useEffect(() => {
    const container = containerRef.current
    if (!container || !scrollElement) return
    const ro = new ResizeObserver(recomputeScrollMargin)
    ro.observe(scrollElement)
    ro.observe(container)
    return () => ro.disconnect()
  }, [scrollElement, recomputeScrollMargin])

  const virtualItems = virtualizer.getVirtualItems()
  const totalSize = virtualizer.getTotalSize()

  const hasScrollElement = scrollElement !== null
  const hasLayout = hasScrollElement && scrollElement!.clientHeight > 0
  const renderedSlots = computeRenderedSlots({
    hasScrollElement,
    hasLayout,
    virtualItems,
    scrollMargin,
    activeId,
    itemIds,
    itemCount: items.length,
    estimateSize,
  })

  const containerStyle = useMemo<CSSProperties>(
    () => ({ height: totalSize }),
    [totalSize],
  )

  return (
    <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
      <div
        ref={handleContainerRef}
        className={styles['virtualized']}
        style={containerStyle}
      >
        {Array.from(renderedSlots.entries()).map(([index, start]) => {
          const item = items[index]
          if (!item) return null
          const id = itemIds[index] ?? ''
          return (
            <VirtualizedRow
              key={id || index}
              index={index}
              start={start}
              isFirst={index === 0}
              isDragging={id === activeId}
              measureRef={virtualizer.measureElement}
            >
              {item}
            </VirtualizedRow>
          )
        })}
      </div>
    </SortableContext>
  )
}
