import type { ComponentListEntry } from './preview-props.js'

const UNCATEGORIZED = ''

export type ComponentListRow =
  | { kind: 'header'; category: string; count: number; collapsed: boolean }
  | { kind: 'item'; entry: ComponentListEntry; itemIndex: number }

/** Entries by category in registry order; uncategorized entries (key `''`) last. */
export function groupEntries(entries: readonly ComponentListEntry[]) {
  const groups = Map.groupBy(
    entries,
    (entry) => entry.category || UNCATEGORIZED,
  )
  const uncategorized = groups.get(UNCATEGORIZED)
  if (uncategorized) {
    groups.delete(UNCATEGORIZED)
    groups.set(UNCATEGORIZED, uncategorized)
  }
  return groups
}

interface BuildRowsOptions {
  matches: ((entry: ComponentListEntry) => boolean) | null
  collapsed: ReadonlySet<string>
}

/**
 * Virtualizer rows plus the navigable items behind them. Headers only appear
 * when at least one entry has a category.
 */
export function buildRows(
  groups: ReadonlyMap<string, readonly ComponentListEntry[]>,
  { matches, collapsed }: BuildRowsOptions,
) {
  const withHeaders = groups.size > 1 || !groups.has(UNCATEGORIZED)
  const items: ComponentListEntry[] = []
  const rows: ComponentListRow[] = []
  const rowIndexOfItem: number[] = []

  for (const [category, entries] of groups) {
    const visible = matches
      ? entries.filter((entry) => matches(entry))
      : entries
    if (visible.length === 0) continue
    const isCollapsed = withHeaders && collapsed.has(category)
    if (withHeaders) {
      rows.push({
        kind: 'header',
        category,
        count: visible.length,
        collapsed: isCollapsed,
      })
    }
    if (isCollapsed) continue
    for (const entry of visible) {
      rowIndexOfItem.push(rows.length)
      rows.push({ kind: 'item', entry, itemIndex: items.length })
      items.push(entry)
    }
  }

  return { items, rows, rowIndexOfItem }
}
