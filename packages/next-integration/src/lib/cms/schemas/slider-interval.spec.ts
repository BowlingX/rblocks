import { describe, expect, it } from 'vitest'

import { clampInterval } from './slider-interval'

describe('clampInterval', () => {
  it('keeps an interval within the field bounds', () => {
    expect(clampInterval(6)).toBe(6)
  })

  it('raises an interval stored below the minimum', () => {
    expect(clampInterval(0)).toBe(1)
    expect(clampInterval(-5)).toBe(1)
  })

  it('lowers an interval stored above the maximum', () => {
    expect(clampInterval(600)).toBe(60)
  })
})
