import { describe, expect, it } from 'vitest'

import { byOrderIndexAsc, byOrderIndexDesc } from './variant-order.js'

const rows = [{ orderIndex: 'a1' }, { orderIndex: 'a0' }, { orderIndex: 'b0' }]

describe('variant order comparators', () => {
  it('sorts ascending with the baseline (lowest key) first', () => {
    expect(rows.toSorted(byOrderIndexAsc).map((r) => r.orderIndex)).toEqual([
      'a0',
      'a1',
      'b0',
    ])
  })

  it('sorts descending with the highest-precedence key first', () => {
    expect(rows.toSorted(byOrderIndexDesc).map((r) => r.orderIndex)).toEqual([
      'b0',
      'a1',
      'a0',
    ])
  })
})
