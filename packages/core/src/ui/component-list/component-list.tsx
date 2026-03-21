'use client'

import { Autocomplete } from '@base-ui/react/autocomplete'
import { useVirtualizer } from '@tanstack/react-virtual'
import clsx from 'clsx'
import { Search } from 'lucide-react'
import React, {
  type ComponentProps,
  type DragEvent,
  type PointerEvent,
  memo,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ComponentRegistry } from '#cms'
import type { SchemaRegistry } from '#cms'
import { ComponentPreview } from '#ui/component-preview'
import { createDragPreview, DRAG_TYPE_CREATE } from '#ui/dnd-constants'
import { Input } from '#ui/form/input'
import { Panel } from '#ui/panel'
import {
  buildComponentListEntries,
  type ComponentListEntry,
} from './preview-props'
import styles from './styles.module.css'

const ITEM_HEIGHT = 152

function getEntryLabel(entry: ComponentListEntry | null) {
  if (!entry) return ''
  return entry.displayLabel || entry.type
}

export interface ComponentListProps extends Omit<
  ComponentProps<'div'>,
  'onSelect'
> {
  /** Component registry mapping type names to schema + component */
  registry: ComponentRegistry<SchemaRegistry>
  /** Callback when a component type is selected */
  onSelect?: (type: string) => void
  /** Callback when a drag starts from the list */
  onDragStart?: () => void
  /** Simulated viewport width for previews */
  viewportWidth?: number
  /** Search placeholder text */
  placeholder?: string
}

export const ComponentList = memo(function ComponentList({
  registry,
  onSelect,
  onDragStart,
  viewportWidth = 1024,
  placeholder = 'Search components...',
  className,
  style,
  ...rest
}: ComponentListProps) {
  const entries = useMemo(() => buildComponentListEntries(registry), [registry])
  const virtualizerRef = useRef<Virtualizer | null>(null)
  const [filterText, setFilterText] = useState('')

  const handleClear = useCallback(() => {
    setFilterText('')
  }, [])

  const handleItemHighlighted: NonNullable<
    Autocomplete.Root.Props<ComponentListEntry>['onItemHighlighted']
  > = useCallback((item, { reason, index }) => {
    const virtualizer = virtualizerRef.current
    if (!item || !virtualizer) return

    const isStart = index === 0
    const isEnd = index === virtualizer.options.count - 1
    const shouldScroll =
      reason === 'none' || (reason === 'keyboard' && (isStart || isEnd))

    if (shouldScroll) {
      queueMicrotask(() => {
        virtualizer.scrollToIndex(index, {
          align: isEnd ? 'start' : 'end',
        })
      })
    }
  }, [])

  return (
    <Panel className={clsx(styles.panel, className)} style={style} {...rest}>
      <Panel.Header title="Components" />
      <Panel.Body className={styles.body}>
        <Autocomplete.Root
          open
          virtualized
          items={entries}
          autoHighlight="always"
          keepHighlight
          value={filterText}
          onValueChange={setFilterText}
          itemToStringValue={getEntryLabel}
          onItemHighlighted={handleItemHighlighted}
        >
          <div className={styles.searchContainer}>
            <Input
              render={<Autocomplete.Input />}
              value={filterText}
              placeholder={placeholder}
              aria-label="Search components"
              startAdornment={<Search />}
              clearable
              onClear={handleClear}
            />
          </div>
          <Autocomplete.Empty className={styles.empty}>
            No matching components
          </Autocomplete.Empty>
          <Autocomplete.List className={styles.listOuter}>
            <VirtualizedItems
              virtualizerRef={virtualizerRef}
              viewportWidth={viewportWidth}
              onSelect={onSelect}
              onDragStart={onDragStart}
            />
          </Autocomplete.List>
        </Autocomplete.Root>
      </Panel.Body>
    </Panel>
  )
})

type Virtualizer = ReturnType<typeof useVirtualizer<HTMLDivElement, Element>>

function VirtualizedItems({
  virtualizerRef,
  viewportWidth,
  onSelect,
  onDragStart,
}: {
  virtualizerRef: React.RefObject<Virtualizer | null>
  viewportWidth: number
  onSelect?: (type: string) => void
  onDragStart?: () => void
}) {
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

  if (!filteredItems.length) return null

  const totalSize = virtualizer.getTotalSize()

  // FIXME: We have some a11y issue here: Element should have focusable content.
  // Not 100% how we can solve it, the spec seems
  return (
    <div
      ref={handleScrollRef}
      className={styles.listContainer}
      role="presentation"
    >
      <div
        className={styles.virtualList}
        style={{ height: totalSize }}
        role="presentation"
      >
        {virtualizer.getVirtualItems().map((virtualItem) => {
          const entry = filteredItems[virtualItem.index]
          if (!entry) return null

          return (
            <ComponentListItem
              key={entry.type}
              entry={entry}
              index={virtualItem.index}
              totalCount={filteredItems.length}
              viewportWidth={viewportWidth}
              onSelect={onSelect}
              onDragStart={onDragStart}
              ref={virtualizer.measureElement}
              virtualStart={virtualItem.start}
            />
          )
        })}
      </div>
    </div>
  )
}

interface BaseUIPointerEvent extends PointerEvent {
  preventBaseUIHandler?: () => void
}

const ComponentListItem = memo(
  React.forwardRef<
    HTMLDivElement,
    {
      entry: ComponentListEntry
      index: number
      totalCount: number
      viewportWidth: number
      onSelect?: (type: string) => void
      onDragStart?: () => void
      virtualStart: number
    }
  >(function ComponentListItem(
    {
      entry,
      index,
      totalCount,
      viewportWidth,
      onSelect,
      onDragStart,
      virtualStart,
    },
    ref,
  ) {
    const label = entry.displayLabel || entry.type

    const handleClick = useCallback(() => {
      onSelect?.(entry.type)
    }, [onSelect, entry.type])

    const handlePointerDownCapture = useCallback((e: BaseUIPointerEvent) => {
      e.preventBaseUIHandler?.()
    }, [])

    const handleDragStart = useCallback(
      (e: DragEvent) => {
        e.dataTransfer.setData(DRAG_TYPE_CREATE, entry.type)
        e.dataTransfer.setData('text/plain', entry.type)
        e.dataTransfer.effectAllowed = 'copyMove'

        const preview = createDragPreview(label)
        e.dataTransfer.setDragImage(preview, 0, 0)
        requestAnimationFrame(() => preview.remove())

        onDragStart?.()
      },
      [entry.type, label, onDragStart],
    )

    return (
      <Autocomplete.Item
        ref={ref}
        value={entry}
        index={index}
        data-index={index}
        className={styles.itemOuter}
        style={
          { '--virtual-start': `${virtualStart}px` } as React.CSSProperties
        }
        onClick={handleClick}
        onPointerDownCapture={handlePointerDownCapture}
        draggable
        onDragStart={handleDragStart}
        aria-setsize={totalCount}
        aria-posinset={index + 1}
      >
        <div className={styles.item}>
          <ComponentPreview
            component={entry.component}
            data={entry.data}
            viewportWidth={viewportWidth}
            className={styles.preview}
          />
          <div className={styles.tag}>
            {entry.treeIcon && (
              <span className={styles.tagIcon}>{entry.treeIcon}</span>
            )}
            <span className={styles.tagText}>{label}</span>
          </div>
        </div>
      </Autocomplete.Item>
    )
  }),
)
