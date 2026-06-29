import { describe, expect, it } from 'vitest'

import {
  historyEntry as entry,
  historyVariant as variant,
} from './__tests__/history-fixtures.js'
import { groupHistoryByVariant } from './group-history-by-variant.js'

const DELETED = 'Deleted variant'

describe('groupHistoryByVariant', () => {
  it('buckets rows by variant and preserves their order within a group', () => {
    const rows = [
      entry({ rowId: 'a-new', variantId: 'va' }),
      entry({ rowId: 'b-new', variantId: 'vb' }),
      entry({ rowId: 'a-old', variantId: 'va' }),
    ]
    const groups = groupHistoryByVariant(
      rows,
      [variant('va', 'Default', 'a0'), variant('vb', 'Campaign', 'a1')],
      DELETED,
    )

    const va = groups.find((group) => group.variantId === 'va')
    const vb = groups.find((group) => group.variantId === 'vb')
    expect(va?.subRows.map((row) => row.rowId)).toEqual(['a-new', 'a-old'])
    expect(vb?.subRows.map((row) => row.rowId)).toEqual(['b-new'])
  })

  it('marks isCurrent only on the newest entry when it is a publish', () => {
    const rows = [
      entry({ rowId: 'a-new', variantId: 'va', action: 'publish' }),
      entry({ rowId: 'a-old', variantId: 'va', action: 'publish' }),
    ]
    const [group] = groupHistoryByVariant(
      rows,
      [variant('va', 'Default', 'a0')],
      DELETED,
    )
    expect(group?.subRows.map((r) => r.isCurrent)).toEqual([true, false])
  })

  it('does not mark a current version when the newest entry is an unpublish', () => {
    const rows = [
      entry({
        rowId: 'a-new',
        variantId: 'va',
        action: 'unpublish',
        publishId: null,
      }),
      entry({ rowId: 'a-old', variantId: 'va', action: 'publish' }),
    ]
    const [group] = groupHistoryByVariant(
      rows,
      [variant('va', 'Default', 'a0')],
      DELETED,
    )
    expect(group?.subRows.some((r) => r.isCurrent)).toBe(false)
  })

  it('resolves variant display names and falls back for deleted variants', () => {
    const rows = [
      entry({ variantId: 'va' }),
      entry({ variantId: null, action: 'unpublish', publishId: null }),
    ]
    const groups = groupHistoryByVariant(
      rows,
      [variant('va', 'Default', 'a0')],
      DELETED,
    )
    const names = groups.map((g) => g.variantName)
    expect(names).toContain('Default')
    expect(names).toContain(DELETED)
  })

  it('orders groups by variant order index, with the deleted group last', () => {
    const rows = [
      entry({ variantId: null }),
      entry({ variantId: 'va' }),
      entry({ variantId: 'vb' }),
    ]
    const groups = groupHistoryByVariant(
      rows,
      [variant('va', 'Default', 'a0'), variant('vb', 'Campaign', 'a1')],
      DELETED,
    )
    expect(groups.map((g) => g.variantName)).toEqual([
      'Campaign',
      'Default',
      DELETED,
    ])
  })

  it('emits groups only for variants that have at least one entry', () => {
    const rows = [entry({ variantId: 'va' })]
    const groups = groupHistoryByVariant(
      rows,
      [variant('va', 'Default', 'a0'), variant('vb', 'Campaign', 'a1')],
      DELETED,
    )
    expect(groups).toHaveLength(1)
    expect(groups[0]?.variantId).toBe('va')
  })
})
