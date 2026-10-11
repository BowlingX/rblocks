import { describe, expect, it } from 'vitest'

import type { ComponentListEntry } from './preview-props.js'

import {
  buildRows,
  groupEntries,
  sectionRowCount,
} from './component-list-rows.js'

function entry(type: string, category?: string): ComponentListEntry {
  return { type, category, component: () => null, data: {} }
}

function shape({ rows, sections }: ReturnType<typeof buildRows>) {
  return rows.map((row, index) => {
    if (row.kind === 'item') return row.entry.type
    const section = sections.find((section) => section.headerRow === index)
    return `# ${row.category}${section?.collapsed ? ' (collapsed)' : ''}`
  })
}

const noFilter = { matches: null, collapsed: new Set<string>() }

describe('buildRows', () => {
  it('keeps a flat list without headers when no entry has a category', () => {
    const groups = groupEntries([entry('a'), entry('b')])
    expect(shape(buildRows(groups, noFilter))).toEqual(['a', 'b'])
  })

  it('groups in registry order with uncategorized entries last', () => {
    const groups = groupEntries([
      entry('a'),
      entry('b', 'Media'),
      entry('c', 'Layout'),
      entry('d', 'Media'),
    ])
    expect(shape(buildRows(groups, noFilter))).toEqual([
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
    const result = buildRows(groups, {
      matches: null,
      collapsed: new Set(['Media']),
    })
    expect(shape(result)).toEqual(['# Media (collapsed)', '# Layout', 'b'])
    expect(result.items.map((item) => item.type)).toEqual(['b'])
    expect(result.rowIndexOfItem).toEqual([2])
    expect(
      result.sections.map((section) => [
        section.headerRow,
        sectionRowCount(section),
      ]),
    ).toEqual([
      [0, 1],
      [1, 2],
    ])
  })

  it('keeps only matching entries and the headers of their groups', () => {
    const groups = groupEntries([entry('a', 'Media'), entry('b', 'Layout')])
    const result = buildRows(groups, {
      matches: (item) => item.type === 'a',
      collapsed: new Set(),
    })
    expect(shape(result)).toEqual(['# Media', 'a'])
  })
})
