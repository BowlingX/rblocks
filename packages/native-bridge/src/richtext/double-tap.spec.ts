import { describe, expect, it } from 'vitest'

import { createTapDetector } from './double-tap.js'

const AT = { x: 100, y: 100 }

function tap(
  taps: ReturnType<typeof createTapDetector>,
  time: number,
  point = AT,
  pointerId = 1,
) {
  taps.down(pointerId, point)
  return taps.up(pointerId, point, time)
}

describe('createTapDetector', () => {
  it('completes a double tap close in time and place', () => {
    const taps = createTapDetector()
    expect(tap(taps, 0)).toBe(false)
    expect(tap(taps, 200, { x: 110, y: 105 })).toBe(true)
  })

  it('starts over after a double tap', () => {
    const taps = createTapDetector()
    tap(taps, 0)
    tap(taps, 100)
    expect(tap(taps, 200)).toBe(false)
  })

  it('takes a late or distant second tap as a first one', () => {
    const taps = createTapDetector()
    tap(taps, 0)
    expect(tap(taps, 500)).toBe(false)
    expect(tap(taps, 600, { x: 200, y: 100 })).toBe(false)
    expect(tap(taps, 700, { x: 200, y: 100 })).toBe(true)
  })

  it('ignores drags', () => {
    const taps = createTapDetector()
    tap(taps, 0)
    taps.down(1, AT)
    expect(taps.up(1, { x: 140, y: 100 }, 100)).toBe(false)
    expect(tap(taps, 200)).toBe(false)
  })

  it('ignores pinches until every finger lifted', () => {
    const taps = createTapDetector()
    tap(taps, 0)
    taps.down(1, AT)
    taps.down(2, { x: 200, y: 200 })
    expect(taps.up(1, AT, 100)).toBe(false)
    expect(taps.up(2, { x: 200, y: 200 }, 110)).toBe(false)
    expect(tap(taps, 200)).toBe(false)
    expect(tap(taps, 300)).toBe(true)
  })

  it('forgets cancelled and unknown pointers', () => {
    const taps = createTapDetector()
    taps.down(1, AT)
    taps.cancel(1)
    expect(taps.up(1, AT, 0)).toBe(false)
    expect(taps.up(9, AT, 10)).toBe(false)
  })
})
