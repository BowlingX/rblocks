import type { ComponentListEntry } from './preview-props.js'

const UNCATEGORIZED = ''

export type ComponentListRow =
  | { kind: 'header'; category: string }
  | { kind: 'item'; entry: ComponentListEntry; itemIndex: number }

export interface ComponentListSection {
  category: string
  count: number
  collapsed: boolean
  headerRow: number
}

/** Rows a section occupies: its header, plus its items unless collapsed. */
export function sectionRowCount(section: ComponentListSection) {
  return section.collapsed ? 1 : section.count + 1
}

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

interface RowsResult {
  items: ComponentListEntry[]
  rows: ComponentListRow[]
  rowIndexOfItem: number[]
  sections: ComponentListSection[]
}

interface GroupRows {
  category: string
  visible: readonly ComponentListEntry[]
  collapsed: boolean
  withHeader: boolean
}

function appendGroup(
  out: RowsResult,
  { category, visible, collapsed, withHeader }: GroupRows,
) {
  if (withHeader) {
    out.sections.push({
      category,
      count: visible.length,
      collapsed,
      headerRow: out.rows.length,
    })
    out.rows.push({ kind: 'header', category })
  }
  if (collapsed) return
  for (const entry of visible) {
    out.rowIndexOfItem.push(out.rows.length)
    out.rows.push({ kind: 'item', entry, itemIndex: out.items.length })
    out.items.push(entry)
  }
}

/**
 * Virtualizer rows plus the navigable items behind them. Headers only appear
 * when at least one entry has a category.
 */
export function buildRows(
  groups: ReadonlyMap<string, readonly ComponentListEntry[]>,
  { matches, collapsed }: BuildRowsOptions,
) {
  const withHeader = groups.size > 1 || !groups.has(UNCATEGORIZED)
  const out: RowsResult = {
    items: [],
    rows: [],
    rowIndexOfItem: [],
    sections: [],
  }
  for (const [category, entries] of groups) {
    const visible = matches
      ? entries.filter((entry) => matches(entry))
      : entries
    if (visible.length === 0) continue
    appendGroup(out, {
      category,
      visible,
      collapsed: withHeader && collapsed.has(category),
      withHeader,
    })
  }
  return out
}
