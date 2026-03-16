'use client'

import { useVirtualizer } from '@tanstack/react-virtual'
import clsx from 'clsx'
import { Search } from 'lucide-react'
import {
  type ChangeEvent,
  type ComponentProps,
  type KeyboardEvent,
  memo,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ComponentRegistry } from '#cms'
import type { SchemaRegistry } from '#cms'
import { ComponentPreview } from '#ui/component-preview'
import { Input } from '#ui/form/input'
import { Panel } from '#ui/panel'
import {
  buildComponentListEntries,
  type ComponentListEntry,
} from './preview-props'
import styles from './styles.module.css'

const ITEM_HEIGHT = 152

export interface ComponentListProps extends Omit<
  ComponentProps<'div'>,
  'onSelect'
> {
  /** Component registry mapping type names to schema + component */
  registry: ComponentRegistry<SchemaRegistry>
  /** Callback when a component type is selected */
  onSelect?: (type: string) => void
  /** Simulated viewport width for previews */
  viewportWidth?: number
  /** Search placeholder text */
  placeholder?: string
}

export const ComponentList = memo(function ComponentList({
  registry,
  onSelect,
  viewportWidth = 1024,
  placeholder = 'Search components...',
  className,
  style,
  ...rest
}: ComponentListProps) {
  const [filterText, setFilterText] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  const entries = useMemo(() => buildComponentListEntries(registry), [registry])

  const filtered = useMemo(() => {
    if (!filterText) return entries
    const lower = filterText.toLowerCase()
    return entries.filter(
      (e) =>
        e.label.toLowerCase().includes(lower) ||
        e.type.toLowerCase().includes(lower),
    )
  }, [entries, filterText])

  const virtualizer = useVirtualizer({
    count: filtered.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ITEM_HEIGHT,
    overscan: 3,
  })

  const handleChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setFilterText(e.target.value)
  }, [])

  const handleClear = useCallback(() => {
    setFilterText('')
  }, [])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') {
        handleClear()
      }
    },
    [handleClear],
  )

  const virtualItems = virtualizer.getVirtualItems()

  return (
    <Panel className={clsx(styles.panel, className)} style={style} {...rest}>
      <Panel.Header title="Components" />
      <Panel.Body className={styles.body}>
        <div className={styles.searchContainer}>
          <Input
            type="text"
            placeholder={placeholder}
            value={filterText}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            aria-label="Search components"
            startAdornment={<Search />}
            clearable
            onClear={handleClear}
          />
        </div>
        <div ref={scrollRef} className={styles.listContainer}>
          {filtered.length === 0 ? (
            <div className={styles.empty}>
              {filterText ? 'No matching components' : 'No components'}
            </div>
          ) : (
            <div
              className={styles.virtualList}
              style={{ height: virtualizer.getTotalSize() }}
            >
              {virtualItems.map((virtualItem) => {
                const entry = filtered[virtualItem.index]
                return (
                  <ComponentListItem
                    key={entry.type}
                    entry={entry}
                    viewportWidth={viewportWidth}
                    onSelect={onSelect}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      height: virtualItem.size,
                      transform: `translateY(${virtualItem.start}px)`,
                    }}
                  />
                )
              })}
            </div>
          )}
        </div>
      </Panel.Body>
    </Panel>
  )
})

const ComponentListItem = memo(function ComponentListItem({
  entry,
  viewportWidth,
  onSelect,
  style,
}: {
  entry: ComponentListEntry
  viewportWidth: number
  onSelect?: (type: string) => void
  style?: React.CSSProperties
}) {
  const handleClick = useCallback(() => {
    onSelect?.(entry.type)
  }, [onSelect, entry.type])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onSelect?.(entry.type)
      }
    },
    [onSelect, entry.type],
  )

  return (
    <div className={styles.itemOuter} style={style}>
      <div
        className={styles.item}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        // FIXME: This needs to be fixed later, will be draggable anyway I guess
        // oxlint-disable-next-line jsx_a11y/prefer-tag-over-role
        role="button"
        aria-label={`Add ${entry.label}`}
      >
        <ComponentPreview
          component={entry.component}
          data={entry.data}
          viewportWidth={viewportWidth}
          style={{ width: '100%', height: '100%' }}
        />
        <div className={styles.tag}>
          {entry.icon && <span className={styles.tagIcon}>{entry.icon}</span>}
          <span className={styles.tagText}>{entry.label}</span>
        </div>
      </div>
    </div>
  )
})
