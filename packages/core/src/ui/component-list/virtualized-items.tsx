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

/** The last item of a category, or of the list, which keeps a gap below it. */
const isSectionEnd = (rows: readonly ComponentListRow[], index: number) =>
  rows[index + 1]?.kind !== 'item'

function rowKey(row: ComponentListRow) {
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
  virtualItems: readonly VirtualItem[],
  measurements: readonly VirtualItem[],
) {
  return sections.flatMap((section, index) => {
    const end = section.headerRow + sectionRowCount(section)
    const inSection = virtualItems.filter(
      (item) => item.index >= section.headerRow && item.index < end,
    )
    const layout = sectionLayout(measurements, section)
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

export function VirtualizedItems({
  virtualizerRef,
  rows,
  sections,
  itemCount,
  onToggleCategory,
}: VirtualizedItemsProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const groupIdPrefix = useId()

  const estimateSize = useCallback(
    (index: number) => {
      if (rows[index]?.kind === 'header') return CATEGORY_HEIGHT
      return isSectionEnd(rows, index) ? ITEM_HEIGHT + SECTION_GAP : ITEM_HEIGHT
    },
    [rows],
  )
  const getItemKey = useCallback(
    (index: number) => {
      const row = rows[index]
      return row ? rowKey(row) : index
    },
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
      if (element) {
        virtualizer.measure()
      }
    },
    [virtualizer],
  )

  const virtualItems = virtualizer.getVirtualItems()
  const totalSize = virtualizer.getTotalSize()

  const virtualListStyle = useMemo(() => ({ height: totalSize }), [totalSize])

  const renderItem = (virtualItem: VirtualItem, offset: number) => {
    const row = rows[virtualItem.index]
    if (row?.kind !== 'item') return null
    return (
      // oxlint-disable-next-line react-doctor/tanstack-virtual-measure-element-requires-data-index -- ComponentListItem sets data-index from its rowIndex prop
      <ComponentListItem
        key={virtualItem.key}
        entry={row.entry}
        index={row.itemIndex}
        rowIndex={virtualItem.index}
        sectionEnd={isSectionEnd(rows, virtualItem.index)}
        totalCount={itemCount}
        ref={virtualizer.measureElement}
        virtualStart={virtualItem.start - offset}
      />
    )
  }

  const shown = visibleSections(
    sections,
    virtualItems,
    virtualizer.measurementsCache,
  )

  return (
    <div
      ref={handleScrollRef}
      className={styles['listContainer']}
      style={LIST_STYLE}
    >
      <div className={styles['virtualList']} style={virtualListStyle}>
        <Autocomplete.List className={styles['listbox']}>
          {sections.length === 0
            ? virtualItems.map((item) => renderItem(item, 0))
            : shown.map(
                ({ section, index, items, layout }) =>
                  !section.collapsed && (
                    <ComponentListGroup
                      key={section.category}
                      id={`${groupIdPrefix}-${index}`}
                      category={section.category}
                      start={layout.itemsStart}
                      size={layout.end - layout.itemsStart}
                    >
                      {items.map((item) => renderItem(item, layout.itemsStart))}
                    </ComponentListGroup>
                  ),
              )}
        </Autocomplete.List>
        {shown.map(({ section, index, layout }) => (
          // oxlint-disable-next-line react-doctor/tanstack-virtual-measure-element-requires-data-index -- the header sets data-index from section.headerRow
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
