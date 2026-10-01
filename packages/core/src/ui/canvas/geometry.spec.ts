import { describe, expect, it } from 'vitest'

import {
  fitWidthTransform,
  nearestDelta,
  revealStartTransform,
} from './geometry.js'

describe('nearestDelta', () => {
  it('keeps a span that already fits in place', () => {
    expect(nearestDelta(20, 30, 0, 100)).toBe(0)
  })

  it('moves the least distance to bring a span in from either side', () => {
    expect(nearestDelta(-40, 30, 0, 100)).toBe(40)
    expect(nearestDelta(90, 30, 0, 100)).toBe(-20)
  })

  it('aligns a span larger than the range to its start', () => {
    expect(nearestDelta(50, 300, 0, 100)).toBe(-50)
    expect(nearestDelta(-50, 300, 0, 100)).toBe(50)
  })
})

describe('revealStartTransform', () => {
  const canvasRect = { left: 0, top: 0, width: 1000, height: 800 } as DOMRect
  const insets = { top: 100, right: 200, bottom: 0, left: 200 }
  const content = { x: 0, y: 0, width: 1500, height: 2000 }
  const base = { x: 0, y: 0, scale: 1 }

  it('zooms a large target to fit with its top at the top of the safe area', () => {
    const target = { x: 100, y: 300, width: 1200, height: 400 }
    expect(
      revealStartTransform({
        canvasRect,
        insets,
        target,
        content,
        base,
        minZoom: 0.1,
      }),
    ).toEqual({ x: 200, y: -50, scale: 0.5 })
  })

  it('never zooms past 100%', () => {
    const target = { x: 100, y: 300, width: 300, height: 100 }
    expect(
      revealStartTransform({
        canvasRect,
        insets,
        target,
        content,
        base,
        minZoom: 0.1,
      }),
    ).toMatchObject({ y: -200, scale: 1 })
  })
})

describe('fitWidthTransform', () => {
  it('keeps the scale at minZoom when the chrome covers the canvas', () => {
    expect(
      fitWidthTransform({
        canvasRect: { left: 0, top: 0, width: 390, height: 800 } as DOMRect,
        insets: { top: 60, right: 308, bottom: 0, left: 308 },
        target: { x: 0, y: 0, width: 1024, height: 2000 },
        base: { x: 0, y: 0, scale: 1 },
        minZoom: 0.1,
      }).scale,
    ).toBe(0.1)
  })
})
