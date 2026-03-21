'use client'

import { Autocomplete } from '@base-ui/react/autocomplete'
import clsx from 'clsx'
import { Search } from 'lucide-react'
import {
  type ComponentProps,
  memo,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ComponentRegistry } from '#cms'
import type { SchemaRegistry } from '#cms'
import { Input } from '#ui/form/input'
import { Panel } from '#ui/panel'
import {
  buildComponentListEntries,
  type ComponentListEntry,
} from './preview-props'
import styles from './styles.module.css'
import { type Virtualizer, VirtualizedItems } from './virtualized-items'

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