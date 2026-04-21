'use client'

import {
  type ComponentProps,
  memo,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'

import { Autocomplete } from '@base-ui/react/autocomplete'
import { clsx } from 'clsx'
import { Monitor, Moon, Search, Smartphone, Sun, Tablet } from 'lucide-react'

import type { ComponentRegistry } from '#cms'
import type { SchemaRegistry } from '#cms'

import { Input } from '#ui/form/input'
import { Panel } from '#ui/panel'
import { ToggleButton } from '#ui/toggle-button'
import { ToggleGroup } from '#ui/toggle-group'

import {
  type ComponentListEntry,
  buildComponentListEntries,
} from './preview-props.js'
import styles from './styles.module.css'
import { VirtualizedItems, type Virtualizer } from './virtualized-items.js'

const VIEWPORT_WIDTHS = {
  mobile: 375,
  tablet: 768,
  desktop: 1024,
} as const

type ViewportPreset = keyof typeof VIEWPORT_WIDTHS

function getEntryLabel(entry: ComponentListEntry | null) {
  if (!entry) return ''
  return entry.displayLabel || entry.type
}

export interface ComponentListProps
  extends
    Omit<ComponentProps<'div'>, 'className' | 'style'>,
    Pick<ComponentProps<typeof Panel>, 'style' | 'className'> {
  /** Component registry mapping type names to schema + component */
  registry: ComponentRegistry<SchemaRegistry>
  /** Callback when a drag starts from the list */
  onDragStart?: () => void
  /** Search placeholder text */
  placeholder?: string
  /** Additional props forwarded to Autocomplete.Root */
  autocompleteProps?: Omit<
    Autocomplete.Root.Props<ComponentListEntry>,
    | 'open'
    | 'virtualized'
    | 'items'
    | 'value'
    | 'onValueChange'
    | 'itemToStringValue'
    | 'onItemHighlighted'
  >
}

export const ComponentList = memo(function ComponentList({
  registry,
  onDragStart,
  placeholder = 'Search components...',
  autocompleteProps,
  className,
  style,
  ...rest
}: ComponentListProps) {
  const entries = useMemo(() => buildComponentListEntries(registry), [registry])
  const virtualizerRef = useRef<Virtualizer | null>(null)
  const [filterText, setFilterText] = useState('')
  const [viewport, setViewport] = useState<ViewportPreset>('desktop')
  const [colorScheme, setColorScheme] = useState<'light' | 'dark'>('light')

  const handleClear = useCallback(() => {
    setFilterText('')
  }, [])

  const handleViewportChange = useCallback((value: string[]) => {
    if (value.length > 0) {
      setViewport(value[0] as ViewportPreset)
    }
  }, [])

  const handleColorSchemeToggle = useCallback((pressed: boolean) => {
    setColorScheme(pressed ? 'dark' : 'light')
  }, [])

  const viewportValue = useMemo(() => [viewport], [viewport])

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

  const headerSuffix = (
    <div className={styles['headerControls']}>
      <ToggleGroup value={viewportValue} onValueChange={handleViewportChange}>
        <ToggleGroup.Item
          value="mobile"
          icon={<Smartphone />}
          aria-label="Mobile preview"
        />
        <ToggleGroup.Item
          value="tablet"
          icon={<Tablet />}
          aria-label="Tablet preview"
        />
        <ToggleGroup.Item
          value="desktop"
          icon={<Monitor />}
          aria-label="Desktop preview"
        />
      </ToggleGroup>
      <div className={styles['separator']} />
      <ToggleButton
        pressed={colorScheme === 'dark'}
        onPressedChange={handleColorSchemeToggle}
        icon={<Sun />}
        activeIcon={<Moon />}
        aria-label="Toggle dark mode"
      />
    </div>
  )

  return (
    <Panel className={clsx(styles['panel'], className)} style={style} {...rest}>
      <Panel.Header title="Components" suffix={headerSuffix} />
      <Panel.Body className={styles['body']}>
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
          {...autocompleteProps}
        >
          <div className={styles['searchContainer']}>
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
          <Autocomplete.Empty className={styles['empty']}>
            No matching components
          </Autocomplete.Empty>
          <Autocomplete.List className={styles['listOuter']}>
            <VirtualizedItems
              virtualizerRef={virtualizerRef}
              viewportWidth={VIEWPORT_WIDTHS[viewport]}
              colorScheme={colorScheme}
              onDragStart={onDragStart}
            />
          </Autocomplete.List>
        </Autocomplete.Root>
      </Panel.Body>
    </Panel>
  )
})
