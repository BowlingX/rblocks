import { describe, expect, it } from 'vitest'

import type { ComponentListEntry } from './preview-props.js'

import { buildRows, groupEntries } from './component-list-rows.js'

function entry(type: string, category?: string): ComponentListEntry {
  return { type, category, component: () => null, data: {} }
}

function shape(rows: ReturnType<typeof buildRows>['rows']) {
  return rows.map((row) =>
    row.kind === 'header'
      ? `# ${row.category}${row.collapsed ? ' (collapsed)' : ''}`
      : row.entry.type,
  )
}

const noFilter = { matches: null, collapsed: new Set<string>() }

describe('buildRows', () => {
  it('keeps a flat list without headers when no entry has a category', () => {
    const groups = groupEntries([entry('a'), entry('b')])
    expect(shape(buildRows(groups, noFilter).rows)).toEqual(['a', 'b'])
  })

  it('groups in registry order with uncategorized entries last', () => {
    const groups = groupEntries([
      entry('a'),
      entry('b', 'Media'),
      entry('c', 'Layout'),
      entry('d', 'Media'),
    ])
    expect(shape(buildRows(groups, noFilter).rows)).toEqual([
      '# Media',
      'b',
      'd',
      '# Layout',
      'c',
      '# ',
      'a',
    ])
  })

  it('drops collapsed items from navigation but keeps their header', () => {
    const groups = groupEntries([entry('a', 'Media'), entry('b', 'Layout')])
    const { rows, items, rowIndexOfItem } = buildRows(groups, {
      matches: null,
      collapsed: new Set(['Media']),
    })
    expect(shape(rows)).toEqual(['# Media (collapsed)', '# Layout', 'b'])
    expect(items.map((item) => item.type)).toEqual(['b'])
    expect(rowIndexOfItem).toEqual([2])
  })

  it('keeps only matching entries and the headers of their groups', () => {
    const groups = groupEntries([entry('a', 'Media'), entry('b', 'Layout')])
    const { rows } = buildRows(groups, {
      matches: (item) => item.type === 'a',
      collapsed: new Set(),
    })
    expect(shape(rows)).toEqual(['# Media', 'a'])
  })
})
