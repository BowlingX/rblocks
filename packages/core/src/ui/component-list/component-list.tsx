'use client'

import { type ComponentProps, type Ref, memo, useMemo, useRef } from 'react'

import { Autocomplete } from '@base-ui/react/autocomplete'
import { cx } from 'cva'
import { Search } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { ComponentRegistry, SchemaRegistry } from '#cms'

import { Input } from '#ui/form/input'
import { Panel } from '#ui/panel'

import type { ComponentListEntry } from './preview-props.js'

import { ComponentListItemContext } from './component-list-context.js'
import { messages } from './component-list.lang.js'
import {
  PreviewAppearanceControls,
  usePreviewAppearance,
} from './preview-appearance.js'
import styles from './styles.module.css'
import { useComponentListRows } from './use-component-list-rows.js'
import { useRevealHighlight } from './use-reveal-highlight.js'
import { VirtualizedItems, type Virtualizer } from './virtualized-items.js'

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
  /** The types to list; every registered type when omitted. */
  types?: ReadonlySet<string> | null
  /** Callback when a drag starts from the list, with the dragged component type */
  onDragStart?: (type: string) => void
  /** Callback when a drag from the list ends */
  onDragEnd?: () => void
  /** Called with the component type on click or Enter */
  onSelectType?: (type: string) => void
  /** Types that ignore click and Enter (rendered muted, still draggable); all when omitted */
  isTypeSelectable?: (type: string) => boolean
  /** Ref to the search input, e.g. a popup's `initialFocus` */
  searchInputRef?: Ref<HTMLInputElement>
  /** Additional props forwarded to Autocomplete.Root */
  autocompleteProps?: Omit<
    Autocomplete.Root.Props<ComponentListEntry>,
    | 'open'
    | 'virtualized'
    | 'items'
    | 'filteredItems'
    | 'value'
    | 'onValueChange'
    | 'itemToStringValue'
    | 'onItemHighlighted'
  >
}

function ComponentListAutocomplete({
  searchInputRef,
  autocompleteProps,
  ...source
}: Pick<
  ComponentListProps,
  'registry' | 'types' | 'searchInputRef' | 'autocompleteProps'
>) {
  const intl = useIntl()
  const virtualizerRef = useRef<Virtualizer | null>(null)
  const list = useComponentListRows(source.registry, source.types)
  const onHighlight = useRevealHighlight(virtualizerRef, list.rowIndexOfItem)

  return (
    <Autocomplete.Root
      open
      inline
      virtualized
      items={list.entries}
      filteredItems={list.items}
      autoHighlight="always"
      keepHighlight
      value={list.filterText}
      onValueChange={list.setQuery}
      itemToStringValue={getEntryLabel}
      onItemHighlighted={onHighlight}
      {...autocompleteProps}
    >
      <div className={styles['searchContainer']}>
        <Input
          ref={searchInputRef}
          render={<Autocomplete.Input />}
          value={list.filterText}
          placeholder={intl.formatMessage(messages.searchComponentsPlaceholder)}
          aria-label={intl.formatMessage(messages.searchComponents)}
          startAdornment={<Search />}
          clearable
          onClear={list.clearQuery}
          onKeyDown={list.onSearchKeyDown}
        />
      </div>
      <Autocomplete.Empty className={styles['empty']}>
        {list.rows.length === 0 &&
          intl.formatMessage(messages.noMatchingComponents)}
      </Autocomplete.Empty>
      <div className={styles['listOuter']}>
        <VirtualizedItems
          virtualizerRef={virtualizerRef}
          rows={list.rows}
          sections={list.sections}
          itemCount={list.items.length}
          onToggleCategory={list.toggleCategory}
        />
      </div>
    </Autocomplete.Root>
  )
}

export const ComponentList = memo(function ComponentList({
  registry,
  types,
  onDragStart,
  onDragEnd,
  onSelectType,
  isTypeSelectable,
  searchInputRef,
  autocompleteProps,
  className,
  ...rest
}: ComponentListProps) {
  const intl = useIntl()
  const appearance = usePreviewAppearance()

  const itemSettings = useMemo(
    () => ({
      viewportWidth: appearance.viewportWidth,
      viewportHeight: appearance.viewportHeight,
      colorScheme: appearance.colorScheme,
      onDragStart,
      onDragEnd,
      onSelectType,
      isTypeSelectable,
    }),
    [
      appearance.viewportWidth,
      appearance.viewportHeight,
      appearance.colorScheme,
      onDragStart,
      onDragEnd,
      onSelectType,
      isTypeSelectable,
    ],
  )

  return (
    <Panel.Root className={cx(styles['panel'], className)} {...rest}>
      <Panel.Header
        title={intl.formatMessage(messages.components)}
        suffix={
          <PreviewAppearanceControls
            viewport={appearance.viewport}
            colorScheme={appearance.colorScheme}
            onViewportChange={appearance.setViewport}
            onColorSchemeChange={appearance.setColorScheme}
          />
        }
      />
      <Panel.Body className={styles['body']}>
        <ComponentListItemContext value={itemSettings}>
          <ComponentListAutocomplete
            registry={registry}
            types={types}
            searchInputRef={searchInputRef}
            autocompleteProps={autocompleteProps}
          />
        </ComponentListItemContext>
      </Panel.Body>
    </Panel.Root>
  )
})
