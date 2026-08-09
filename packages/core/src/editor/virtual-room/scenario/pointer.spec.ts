import { describe, expect, it } from 'vitest'

import { easeInOutCubic, pointerPathPoint, tweenDurationMs } from './pointer.js'

describe('easeInOutCubic', () => {
  it('anchors the curve at both ends', () => {
    expect(easeInOutCubic(0)).toBe(0)
    expect(easeInOutCubic(0.5)).toBe(0.5)
    expect(easeInOutCubic(1)).toBe(1)
  })

  it('is monotonic', () => {
    let previous = 0
    for (let step = 1; step <= 10; step++) {
      const value = easeInOutCubic(step / 10)
      expect(value).toBeGreaterThanOrEqual(previous)
      previous = value
    }
  })
})

describe('pointerPathPoint', () => {
  const from = { x: 0, y: 100 }
  const to = { x: 200, y: 300 }

  it('starts at from and ends at to', () => {
    expect(pointerPathPoint(from, to, 0)).toEqual(from)
    expect(pointerPathPoint(from, to, 1)).toEqual(to)
  })

  it('clamps t outside the unit range', () => {
    expect(pointerPathPoint(from, to, -1)).toEqual(from)
    expect(pointerPathPoint(from, to, 2)).toEqual(to)
  })
})

describe('tweenDurationMs', () => {
  it('clamps short hops to the minimum duration', () => {
    expect(tweenDurationMs({ x: 0, y: 0 }, { x: 10, y: 0 })).toBe(250)
  })

  it('clamps long hops to the maximum duration', () => {
    expect(tweenDurationMs({ x: 0, y: 0 }, { x: 100_000, y: 0 })).toBe(900)
  })

  it('scales with distance in between', () => {
    const duration = tweenDurationMs({ x: 0, y: 0 }, { x: 600, y: 0 })
    expect(duration).toBe(500)
  })
})
