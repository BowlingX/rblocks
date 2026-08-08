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
import { cx } from 'cva'
import { Monitor, Moon, Search, Smartphone, Sun, Tablet } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { ComponentRegistry, SchemaRegistry } from '#cms'

import { Input } from '#ui/form/input'
import { Panel } from '#ui/panel'
import { useResolvedColorScheme } from '#ui/theme'
import { ToggleButton } from '#ui/toggle-button'
import { ToggleGroup } from '#ui/toggle-group'

import { messages } from './component-list.lang.js'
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
    Omit<
      ComponentProps<'div'>,
      'className' | 'style' | 'onDragStart' | 'onDragEnd'
    >,
    Pick<ComponentProps<typeof Panel.Root>, 'style' | 'className'> {
  /** Component registry mapping type names to schema + component */
  registry: ComponentRegistry<SchemaRegistry>
  /** Callback when a drag starts from the list, with the dragged component type */
  onDragStart?: (type: string) => void
  /** Callback when a drag from the list ends */
  onDragEnd?: () => void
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
  onDragEnd,
  autocompleteProps,
  className,
  style,
  ...rest
}: ComponentListProps) {
  const intl = useIntl()
  const entries = useMemo(() => buildComponentListEntries(registry), [registry])
  const virtualizerRef = useRef<Virtualizer | null>(null)
  const [filterText, setFilterText] = useState('')
  const [viewport, setViewport] = useState<ViewportPreset>('desktop')
  const ambientScheme = useResolvedColorScheme()
  const [schemeOverride, setSchemeOverride] = useState<'light' | 'dark' | null>(
    null,
  )
  const colorScheme = schemeOverride ?? ambientScheme

  const handleClear = useCallback(() => {
    setFilterText('')
  }, [])

  const handleViewportChange = useCallback((value: string[]) => {
    if (value.length > 0) {
      setViewport(value[0] as ViewportPreset)
    }
  }, [])

  const handleColorSchemeToggle = useCallback((pressed: boolean) => {
    setSchemeOverride(pressed ? 'dark' : 'light')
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
      <ToggleGroup.Root
        value={viewportValue}
        onValueChange={handleViewportChange}
      >
        <ToggleGroup.Item
          value="mobile"
          icon={<Smartphone />}
          aria-label={intl.formatMessage(messages.mobilePreview)}
        />
        <ToggleGroup.Item
          value="tablet"
          icon={<Tablet />}
          aria-label={intl.formatMessage(messages.tabletPreview)}
        />
        <ToggleGroup.Item
          value="desktop"
          icon={<Monitor />}
          aria-label={intl.formatMessage(messages.desktopPreview)}
        />
      </ToggleGroup.Root>
      <div className={styles['separator']} />
      <ToggleButton
        pressed={colorScheme === 'dark'}
        onPressedChange={handleColorSchemeToggle}
        icon={<Sun />}
        activeIcon={<Moon />}
        aria-label={intl.formatMessage(messages.toggleDarkMode)}
      />
    </div>
  )

  return (
    <Panel.Root
      className={cx(styles['panel'], className)}
      style={style}
      {...rest}
    >
      <Panel.Header
        title={intl.formatMessage(messages.components)}
        suffix={headerSuffix}
      />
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
              placeholder={intl.formatMessage(
                messages.searchComponentsPlaceholder,
              )}
              aria-label={intl.formatMessage(messages.searchComponents)}
              startAdornment={<Search />}
              clearable
              onClear={handleClear}
            />
          </div>
          <Autocomplete.Empty className={styles['empty']}>
            {intl.formatMessage(messages.noMatchingComponents)}
          </Autocomplete.Empty>
          <Autocomplete.List className={styles['listOuter']}>
            <VirtualizedItems
              virtualizerRef={virtualizerRef}
              viewportWidth={VIEWPORT_WIDTHS[viewport]}
              colorScheme={colorScheme}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
            />
          </Autocomplete.List>
        </Autocomplete.Root>
      </Panel.Body>
    </Panel.Root>
  )
})
