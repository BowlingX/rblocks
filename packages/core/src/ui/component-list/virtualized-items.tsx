'use client'

import {
  type CSSProperties,
  type RefObject,
  useCallback,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react'

import { Autocomplete } from '@base-ui/react/autocomplete'
import { type VirtualItem, useVirtualizer } from '@tanstack/react-virtual'

import {
  ComponentListCategoryHeader,
  type ComponentListCategoryHeaderProps,
  ComponentListGroup,
} from './component-list-category.js'
import { ComponentListItem } from './component-list-item.js'
import {
  type ComponentListRow,
  type ComponentListSection,
  sectionRowCount,
} from './component-list-rows.js'
import styles from './styles.module.css'

const ITEM_HEIGHT = 152
const SECTION_GAP = 8
const CATEGORY_HEIGHT = 37
const LIST_STYLE = {
  '--category-height': `${CATEGORY_HEIGHT}px`,
} as CSSProperties

export type Virtualizer = ReturnType<
  typeof useVirtualizer<HTMLDivElement, Element>
>

const isSectionEnd = (rows: readonly ComponentListRow[], index: number) =>
  rows[index + 1]?.kind !== 'item'

function rowKey(row: ComponentListRow | undefined, index: number) {
  if (!row) return index
  return row.kind === 'header'
    ? `header:${row.category}`
    : `item:${row.entry.type}`
}

function sectionLayout(
  measurements: readonly VirtualItem[],
  section: ComponentListSection,
) {
  const header = measurements[section.headerRow]
  const last = measurements[section.headerRow + sectionRowCount(section) - 1]
  if (!header || !last) return null
  return { start: header.start, itemsStart: header.end, end: last.end }
}

/** Sections with at least one row in range, their item rows and offsets. */
function visibleSections(
  sections: readonly ComponentListSection[],
  virtualizer: Virtualizer,
) {
  const virtualItems = virtualizer.getVirtualItems()
  return sections.flatMap((section, index) => {
    const end = section.headerRow + sectionRowCount(section)
    const inSection = virtualItems.filter(
      (item) => item.index >= section.headerRow && item.index < end,
    )
    const layout = sectionLayout(virtualizer.measurementsCache, section)
    if (inSection.length === 0 || !layout) return []
    const items = inSection.filter((item) => item.index > section.headerRow)
    return [{ section, index, items, layout }]
  })
}

interface VirtualizedItemsProps {
  virtualizerRef: RefObject<Virtualizer | null>
  rows: readonly ComponentListRow[]
  sections: readonly ComponentListSection[]
  itemCount: number
  onToggleCategory: ComponentListCategoryHeaderProps['onToggle']
}

function renderItem(
  list: Pick<VirtualizedItemsProps, 'rows' | 'itemCount'> &
    Pick<Virtualizer, 'measureElement'>,
  virtualItem: VirtualItem,
  offset: number,
) {
  const row = list.rows[virtualItem.index]
  if (row?.kind !== 'item') return null
  return (
    <ComponentListItem
      key={virtualItem.key}
      entry={row.entry}
      index={row.itemIndex}
      rowIndex={virtualItem.index}
      sectionEnd={isSectionEnd(list.rows, virtualItem.index)}
      totalCount={list.itemCount}
      ref={list.measureElement}
      virtualStart={virtualItem.start - offset}
    />
  )
}

function useSectionVirtualizer({
  virtualizerRef,
  rows,
  sections,
}: Pick<VirtualizedItemsProps, 'virtualizerRef' | 'rows' | 'sections'>) {
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const estimateSize = useCallback(
    (index: number) => {
      if (rows[index]?.kind === 'header') return CATEGORY_HEIGHT
      return isSectionEnd(rows, index) ? ITEM_HEIGHT + SECTION_GAP : ITEM_HEIGHT
    },
    [rows],
  )
  const getItemKey = useCallback(
    (index: number) => rowKey(rows[index], index),
    [rows],
  )

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize,
    getItemKey,
    scrollPaddingStart: sections.length > 0 ? CATEGORY_HEIGHT : 0,
    overscan: 3,
  })

  useImperativeHandle(virtualizerRef, () => virtualizer)

  const handleScrollRef = useCallback(
    (element: HTMLDivElement | null) => {
      scrollRef.current = element
      if (element) virtualizer.measure()
    },
    [virtualizer],
  )

  const totalSize = virtualizer.getTotalSize()
  const listStyle = useMemo(() => ({ height: totalSize }), [totalSize])
  return { virtualizer, handleScrollRef, listStyle }
}

export function VirtualizedItems({
  onToggleCategory,
  ...props
}: VirtualizedItemsProps) {
  const groupIdPrefix = useId()
  const { virtualizer, handleScrollRef, listStyle } =
    useSectionVirtualizer(props)
  const shown = visibleSections(props.sections, virtualizer)
  const items = { ...props, measureElement: virtualizer.measureElement }

  return (
    <div
      ref={handleScrollRef}
      className={styles['listContainer']}
      style={LIST_STYLE}
    >
      <div className={styles['virtualList']} style={listStyle}>
        <Autocomplete.List className={styles['listbox']}>
          {props.sections.length === 0
            ? virtualizer
                .getVirtualItems()
                .map((item) => renderItem(items, item, 0))
            : shown.map(
                ({ section, index, items: inSection, layout }) =>
                  !section.collapsed && (
                    <ComponentListGroup
                      key={section.category}
                      id={`${groupIdPrefix}-${index}`}
                      category={section.category}
                      start={layout.itemsStart}
                      size={layout.end - layout.itemsStart}
                    >
                      {inSection.map((item) =>
                        renderItem(items, item, layout.itemsStart),
                      )}
                    </ComponentListGroup>
                  ),
              )}
        </Autocomplete.List>
        {shown.map(({ section, index, layout }) => (
          <ComponentListCategoryHeader
            key={section.category}
            section={section}
            groupId={`${groupIdPrefix}-${index}`}
            start={layout.start}
            size={layout.end - layout.start}
            onToggle={onToggleCategory}
            ref={virtualizer.measureElement}
          />
        ))}
      </div>
    </div>
  )
}
