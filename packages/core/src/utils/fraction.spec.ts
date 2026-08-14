import { describe, expect, it } from 'vitest'

import { FRACTION_PRECISION, roundFraction } from './fraction.js'

describe('roundFraction', () => {
  it('quantizes floating point noise', () => {
    expect(roundFraction(1 - (1 - 0.1))).toBe(0.1)
  })

  it('clamps out-of-range input', () => {
    expect(roundFraction(-0.5)).toBe(0)
    expect(roundFraction(1.5)).toBe(1)
  })

  it('leaves grid points exactly fixed, so equal geometry compares with ===', () => {
    for (const value of [0, 0.25, 0.5, 0.75, 1]) {
      expect(roundFraction(value)).toBe(value)
      expect(roundFraction(roundFraction(value))).toBe(value)
    }
  })

  it('collapses anything within half a grid step onto the grid point', () => {
    const halfStep = 1 / FRACTION_PRECISION / 2
    expect(roundFraction(0.5 + halfStep * 0.9)).toBe(0.5)
    expect(roundFraction(0.5 - halfStep * 0.9)).toBe(0.5)
  })
})
