import { describe, expect, it } from 'vitest'

import { easeOut } from './ease-out'

describe('easeOut', () => {
  it('starts and rests where the movement does', () => {
    expect([-1, 0, 1, 2].map(easeOut)).toEqual([0, 0, 1, 1])
  })

  it('gets slower until it stands still', () => {
    const steps = Array.from(
      { length: 20 },
      (_, index) => easeOut((index + 1) / 20) - easeOut(index / 20),
    )
    expect(steps).toEqual(steps.toSorted((a, b) => b - a))
    expect(steps.at(-1)).toBeLessThan(0.001)
  })
})
