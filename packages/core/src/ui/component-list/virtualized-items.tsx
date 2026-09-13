'use client'

import {
  type RefObject,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react'

import { Autocomplete } from '@base-ui/react/autocomplete'
import { useVirtualizer } from '@tanstack/react-virtual'

import type { ComponentListEntry } from './preview-props.js'

import {
  ComponentListItem,
  type ComponentListItemProps,
} from './component-list-item.js'
import styles from './styles.module.css'

const ITEM_HEIGHT = 152

export type Virtualizer = ReturnType<
  typeof useVirtualizer<HTMLDivElement, Element>
>

export interface VirtualizedItemsProps extends Pick<
  ComponentListItemProps,
  'viewportWidth' | 'colorScheme' | 'onDragStart' | 'onDragEnd'
> {
  virtualizerRef: RefObject<Virtualizer | null>
}

export function VirtualizedItems({
  virtualizerRef,
  viewportWidth,
  colorScheme,
  onDragStart,
  onDragEnd,
}: VirtualizedItemsProps) {
  const filteredItems = Autocomplete.useFilteredItems<ComponentListEntry>()
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const virtualizer = useVirtualizer({
    count: filteredItems.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ITEM_HEIGHT,
    overscan: 3,
  })

  useImperativeHandle(virtualizerRef, () => virtualizer)

  const handleScrollRef = useCallback(
    (element: HTMLDivElement | null) => {
      scrollRef.current = element
      if (element) {
        virtualizer.measure()
      }
    },
    [virtualizer],
  )

  const totalSize = virtualizer.getTotalSize()

  const virtualListStyle = useMemo(() => ({ height: totalSize }), [totalSize])

  if (filteredItems.length === 0) return null

  // FIXME: We have some a11y issue here: Element should have focusable content.
  // Not 100% how we can solve it, the spec seems
  return (
    <div
      ref={handleScrollRef}
      className={styles['listContainer']}
      role="presentation"
    >
      <div
        className={styles['virtualList']}
        style={virtualListStyle}
        role="presentation"
      >
        {virtualizer.getVirtualItems().map((virtualItem) => {
          const entry = filteredItems[virtualItem.index]
          if (!entry) return null

          return (
            // oxlint-disable-next-line react-doctor/tanstack-virtual-measure-element-requires-data-index -- ComponentListItem sets data-index from its index prop
            <ComponentListItem
              key={entry.type}
              entry={entry}
              index={virtualItem.index}
              totalCount={filteredItems.length}
              viewportWidth={viewportWidth}
              colorScheme={colorScheme}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
              ref={virtualizer.measureElement}
              virtualStart={virtualItem.start}
            />
          )
        })}
      </div>
    </div>
  )
}
