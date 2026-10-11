'use client'

import { type KeyboardEvent, useCallback, useMemo, useState } from 'react'

import { Autocomplete } from '@base-ui/react/autocomplete'

import type { ComponentRegistry, SchemaRegistry } from '#cms'

import { buildRows, groupEntries } from './component-list-rows.js'
import {
  type ComponentListEntry,
  buildComponentListEntries,
} from './preview-props.js'

type Filter = ReturnType<typeof Autocomplete.useFilter>

const NONE_COLLAPSED: ReadonlySet<string> = new Set()

function entryMatcher(filter: Filter, query: string) {
  const trimmed = query.trim()
  if (!trimmed) return null
  return (entry: ComponentListEntry) =>
    [entry.displayLabel, entry.type, entry.category].some(
      (text) => text != null && filter.contains(text, trimmed),
    )
}

/**
 * Search and collapse state of the list; a new query expands every group.
 * Escape clears the query first and only then reaches the host, e.g. to close a popover.
 */
export function useComponentListRows(
  registry: ComponentRegistry<SchemaRegistry>,
) {
  const entries = useMemo(() => buildComponentListEntries(registry), [registry])
  const groups = useMemo(() => groupEntries(entries), [entries])
  const [filterText, setFilterText] = useState('')
  const [collapsed, setCollapsed] =
    useState<ReadonlySet<string>>(NONE_COLLAPSED)
  const filter = Autocomplete.useFilter()

  const rows = useMemo(
    () =>
      buildRows(groups, {
        matches: entryMatcher(filter, filterText),
        collapsed,
      }),
    [groups, filter, filterText, collapsed],
  )

  const setQuery = useCallback((value: string) => {
    setFilterText(value)
    setCollapsed(NONE_COLLAPSED)
  }, [])

  const clearQuery = useCallback(() => {
    setQuery('')
  }, [setQuery])

  const onSearchKeyDown = useCallback(
    (event: KeyboardEvent & { preventBaseUIHandler?: () => void }) => {
      if (event.key !== 'Escape') return
      event.preventBaseUIHandler?.()
      if (!filterText) return
      event.stopPropagation()
      setQuery('')
    },
    [filterText, setQuery],
  )

  const toggleCategory = useCallback((category: string) => {
    setCollapsed((previous) =>
      previous.symmetricDifference(new Set([category])),
    )
  }, [])

  return {
    entries,
    filterText,
    setQuery,
    clearQuery,
    onSearchKeyDown,
    toggleCategory,
    ...rows,
  }
}
