import { describe, expect, it } from 'vitest'

import { rangeStep, shiftNudge } from './pixel-range-step.js'

const FULL = { lower: 0, upper: 4000 }

describe('rangeStep', () => {
  it('scales the nudge to the axis', () => {
    expect(rangeStep(4000)).toBe(20)
    expect(rangeStep(1000)).toBe(5)
  })

  it('never drops below a whole pixel', () => {
    expect(rangeStep(10)).toBe(1)
    expect(rangeStep(0)).toBe(1)
  })
})

describe('shiftNudge', () => {
  it('moves ten steps in the arrow direction', () => {
    expect(shiftNudge('ArrowRight', true, 400, 20, FULL)).toBe(600)
    expect(shiftNudge('ArrowLeft', true, 400, 20, FULL)).toBe(200)
    expect(shiftNudge('ArrowUp', true, 400, 20, FULL)).toBe(600)
    expect(shiftNudge('ArrowDown', true, 400, 20, FULL)).toBe(200)
  })

  it('declines without shift, so the native step still applies', () => {
    expect(shiftNudge('ArrowRight', false, 400, 20, FULL)).toBeNull()
  })

  it('declines for keys it does not own', () => {
    expect(shiftNudge('Home', true, 400, 20, FULL)).toBeNull()
    expect(shiftNudge('a', true, 400, 20, FULL)).toBeNull()
  })

  it('clamps to the range', () => {
    expect(shiftNudge('ArrowLeft', true, 100, 20, FULL)).toBe(0)
    expect(shiftNudge('ArrowRight', true, 3950, 20, FULL)).toBe(4000)
  })

  it('respects a lower bound above zero', () => {
    const bounded = { lower: 200, upper: 4000 }
    expect(shiftNudge('ArrowLeft', true, 300, 20, bounded)).toBe(200)
  })
})
