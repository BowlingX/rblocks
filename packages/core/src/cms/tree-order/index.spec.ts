import { describe, expect, it } from 'vitest'

import { nextOrderIndex, orderIndexBetween } from './index.js'

describe('nextOrderIndex', () => {
  it('starts a tree at the first key', () => {
    expect(nextOrderIndex([])).toBe('a0')
  })

  it('appends after the highest key regardless of input order', () => {
    expect(nextOrderIndex(['a0', 'a1'])).toBe('a2')
    expect(nextOrderIndex(['a1', 'a0'])).toBe('a2')
  })

  it('appends past legacy duplicate keys rather than reusing one', () => {
    expect(nextOrderIndex(['a0', 'a0', 'a0'])).toBe('a1')
  })
})

describe('orderIndexBetween', () => {
  it('splits an open range', () => {
    const key = orderIndexBetween('a0', 'a1')

    expect(key > 'a0').toBe(true)
    expect(key < 'a1').toBe(true)
  })

  it('appends when unbounded above', () => {
    expect(orderIndexBetween('a0', null)).toBe('a1')
  })

  it('appends instead of throwing when the bounds collide', () => {
    expect(orderIndexBetween('a0', 'a0')).toBe('a1')
  })

  it('appends instead of throwing when the bounds are inverted', () => {
    expect(orderIndexBetween('a1', 'a0')).toBe('a2')
  })
})
