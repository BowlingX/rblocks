import { describe, expect, it } from 'vitest'

import type { Anchor } from '#cms/assets/anchor.js'

import type { NormRect } from './image-transform.js'

import {
  EDGE_SNAP_TARGETS,
  clampRectToBounds,
  fitRectToRatio,
  moveCropRect,
  moveFocalPoint,
  normalizedRatio,
  resizeCropRect,
  snapRectAxis,
  snapValue,
} from './crop-geometry.js'

const MIN = { x: 0.02, y: 0.02 }

const START: NormRect = { x: 0.2, y: 0.2, width: 0.4, height: 0.4 }

function resize(
  anchor: Anchor,
  pointer: { x: number; y: number },
  ratio: number | null = null,
) {
  return resizeCropRect({
    start: START,
    anchor,
    pointer,
    ratio,
    min: MIN,
    snap: null,
  })
}

describe('snapValue', () => {
  it('snaps to the nearest target inside the threshold', () => {
    expect(snapValue(0.34, EDGE_SNAP_TARGETS, 0.02)).toBe(1 / 3)
  })

  it('leaves values outside the threshold alone', () => {
    expect(snapValue(0.4, EDGE_SNAP_TARGETS, 0.02)).toBe(0.4)
  })
})

describe('snapRectAxis', () => {
  it('prefers whichever of the edges or the centre is closest', () => {
    expect(snapRectAxis(0.24, 0.5, 0.02)).toBeCloseTo(0.25, 10)
  })

  it('leaves a rect with no nearby reference alone', () => {
    expect(snapRectAxis(0.1, 0.15, 0.01)).toBe(0.1)
  })
})

describe('clampRectToBounds', () => {
  it('translates rather than resizing', () => {
    expect(
      clampRectToBounds({ x: 0.9, y: 0, width: 0.3, height: 0.2 }),
    ).toEqual({ x: 0.7, y: 0, width: 0.3, height: 0.2 })
  })

  it('leaves an in-bounds rect untouched', () => {
    expect(clampRectToBounds(START)).toEqual(START)
  })
})

describe('normalizedRatio', () => {
  it('converts a display aspect into the normalized domain', () => {
    expect(normalizedRatio(1, { width: 2000, height: 1000 })).toBe(0.5)
  })
})

describe('fitRectToRatio', () => {
  const display = { width: 2000, height: 1000 }

  it('produces a pixel square for 1:1 on a non-square image', () => {
    const fitted = fitRectToRatio(
      { x: 0, y: 0, width: 1, height: 1 },
      normalizedRatio(1, display),
    )
    expect(fitted.width * display.width).toBeCloseTo(
      fitted.height * display.height,
      10,
    )
  })

  it('preserves the centre', () => {
    const fitted = fitRectToRatio(START, 0.5)
    expect(fitted.x + fitted.width / 2).toBeCloseTo(
      START.x + START.width / 2,
      10,
    )
    expect(fitted.y + fitted.height / 2).toBeCloseTo(
      START.y + START.height / 2,
      10,
    )
  })

  it('does not ratchet when switching back and forth', () => {
    const square = normalizedRatio(1, display)
    const wide = normalizedRatio(16 / 9, display)
    const round = fitRectToRatio(fitRectToRatio(START, square), wide)
    const back = fitRectToRatio(round, square)
    expect(back.width).toBeCloseTo(fitRectToRatio(START, square).width, 9)
    expect(back.height).toBeCloseTo(fitRectToRatio(START, square).height, 9)
  })

  it('stays inside the bounds for an extreme ratio', () => {
    const fitted = fitRectToRatio({ x: 0, y: 0, width: 1, height: 1 }, 4)
    expect(fitted.x).toBeGreaterThanOrEqual(0)
    expect(fitted.y).toBeGreaterThanOrEqual(0)
    expect(fitted.x + fitted.width).toBeLessThanOrEqual(1)
    expect(fitted.y + fitted.height).toBeLessThanOrEqual(1)
  })
})

describe('resizeCropRect', () => {
  it('pins the opposite corner', () => {
    const se = resize('se', { x: 0.8, y: 0.9 })
    expect(se.x).toBeCloseTo(0.2, 10)
    expect(se.y).toBeCloseTo(0.2, 10)

    const nw = resize('nw', { x: 0.1, y: 0.05 })
    expect(nw.x + nw.width).toBeCloseTo(0.6, 10)
    expect(nw.y + nw.height).toBeCloseTo(0.6, 10)
  })

  it('drives only its own axis for a free edge drag', () => {
    const north = resize('n', { x: 0.9, y: 0.1 })
    expect(north.x).toBeCloseTo(START.x, 10)
    expect(north.width).toBeCloseTo(START.width, 10)
    expect(north.y).toBeCloseTo(0.1, 10)
  })

  it('keeps the ratio exact on a corner drag', () => {
    const resized = resize('se', { x: 0.9, y: 0.5 }, 0.5)
    expect(resized.width / resized.height).toBeCloseTo(0.5, 10)
  })

  it('ignores motion perpendicular to the locked diagonal', () => {
    const along = resize('se', { x: 0.6, y: 0.6 }, 1)
    const perpendicular = resize('se', { x: 0.7, y: 0.5 }, 1)
    expect(perpendicular.width).toBeCloseTo(along.width, 10)
    expect(perpendicular.height).toBeCloseTo(along.height, 10)
  })

  it('re-centres the derived axis on a locked edge drag', () => {
    const resized = resize('s', { x: 0.5, y: 0.8 }, 0.5)
    expect(resized.x + resized.width / 2).toBeCloseTo(
      START.x + START.width / 2,
      10,
    )
  })

  it('scales instead of shearing when a locked drag hits the bounds', () => {
    const resized = resize('se', { x: 5, y: 5 }, 0.5)
    expect(resized.width / resized.height).toBeCloseTo(0.5, 10)
    expect(resized.x + resized.width).toBeLessThanOrEqual(1 + 1e-9)
    expect(resized.y + resized.height).toBeLessThanOrEqual(1 + 1e-9)
  })

  it('holds the minimum size at the pivot', () => {
    const resized = resize('se', { x: 0.2, y: 0.2 })
    expect(resized.x).toBeCloseTo(0.2, 10)
    expect(resized.y).toBeCloseTo(0.2, 10)
    expect(resized.width).toBeCloseTo(MIN.x, 10)
    expect(resized.height).toBeCloseTo(MIN.y, 10)
  })

  it('flips past the pinned corner on a free drag', () => {
    const resized = resize('se', { x: 0, y: 0 })
    expect(resized.x + resized.width).toBeCloseTo(0.2, 10)
    expect(resized.y + resized.height).toBeCloseTo(0.2, 10)
    expect(resized.width).toBeCloseTo(0.2, 10)
    expect(resized.height).toBeCloseTo(0.2, 10)
  })

  it('flips one axis at a time', () => {
    const resized = resize('se', { x: 0.1, y: 0.9 })
    expect(resized.x).toBeCloseTo(0.1, 10)
    expect(resized.x + resized.width).toBeCloseTo(0.2, 10)
    expect(resized.y).toBeCloseTo(0.2, 10)
    expect(resized.y + resized.height).toBeCloseTo(0.9, 10)
  })

  it('flips an edge across its own axis only', () => {
    const resized = resize('n', { x: 0.9, y: 0.9 })
    expect(resized.x).toBeCloseTo(START.x, 10)
    expect(resized.width).toBeCloseTo(START.width, 10)
    expect(resized.y).toBeCloseTo(0.6, 10)
    expect(resized.y + resized.height).toBeCloseTo(0.9, 10)
  })

  it('flips a locked corner drag and keeps the ratio', () => {
    const resized = resize('se', { x: 0, y: 0 }, 0.5)
    expect(resized).toEqual({ x: 0.1, y: 0, width: 0.1, height: 0.2 })
  })

  it('mirrors the locked size across the pivot', () => {
    const before = resize('se', { x: 0.21, y: 0.4 }, 1)
    const after = resize('se', { x: 0.19, y: 0.4 }, 1)
    expect(after.width).toBeCloseTo(before.width, 10)
    expect(after.x + after.width).toBeCloseTo(0.2, 10)
  })

  it('holds the minimum on the original side when there is no room to flip', () => {
    const resized = resizeCropRect({
      start: { x: 0, y: 0, width: 1, height: 1 },
      anchor: 'se',
      pointer: { x: -0.1, y: -0.1 },
      ratio: null,
      min: MIN,
      snap: null,
    })
    expect(resized.x).toBeCloseTo(0, 10)
    expect(resized.y).toBeCloseTo(0, 10)
    expect(resized.width).toBeCloseTo(MIN.x, 10)
    expect(resized.height).toBeCloseTo(MIN.y, 10)
  })

  it('holds the minimum on a locked drag too', () => {
    for (const anchor of ['se', 'nw', 'n', 'e'] as const) {
      const resized = resize(anchor, { x: 0.5, y: 0.5 }, 0.5)
      expect(resized.width).toBeGreaterThanOrEqual(MIN.x - 1e-9)
      expect(resized.height).toBeGreaterThanOrEqual(MIN.y - 1e-9)
    }
  })

  it('snaps the driven edge', () => {
    const resized = resizeCropRect({
      start: START,
      anchor: 'e',
      pointer: { x: 0.665, y: 0.4 },
      ratio: null,
      min: MIN,
      snap: { x: 0.01, y: 0.01 },
    })
    expect(resized.x + resized.width).toBeCloseTo(2 / 3, 10)
  })
})

describe('moveCropRect', () => {
  it('translates without resizing', () => {
    const moved = moveCropRect({
      start: START,
      delta: { x: 0.1, y: -0.05 },
      snap: null,
    })
    expect(moved.width).toBe(START.width)
    expect(moved.height).toBe(START.height)
    expect(moved.x).toBeCloseTo(0.3, 10)
    expect(moved.y).toBeCloseTo(0.15, 10)
  })

  it('clamps at the bounds without shrinking', () => {
    const moved = moveCropRect({
      start: START,
      delta: { x: 5, y: 5 },
      snap: null,
    })
    expect(moved.width).toBe(START.width)
    expect(moved.x + moved.width).toBeCloseTo(1, 10)
    expect(moved.y + moved.height).toBeCloseTo(1, 10)
  })

  it('snaps the centre to the middle', () => {
    const moved = moveCropRect({
      start: START,
      delta: { x: 0.095, y: 0 },
      snap: { x: 0.02, y: 0.02 },
    })
    expect(moved.x + moved.width / 2).toBeCloseTo(0.5, 10)
  })
})

describe('moveFocalPoint', () => {
  const bounds: NormRect = { x: 0.2, y: 0.2, width: 0.4, height: 0.4 }

  it('clamps the point into the crop', () => {
    const moved = moveFocalPoint({
      point: { x: 0.9, y: 0 },
      bounds,
      snap: null,
    })
    expect(moved.x).toBeCloseTo(0.6, 10)
    expect(moved.y).toBeCloseTo(0.2, 10)
  })

  it('snaps to the crop thirds', () => {
    const moved = moveFocalPoint({
      point: { x: 0.34, y: 0.5 },
      bounds,
      snap: { x: 0.02, y: 0.02 },
    })
    expect(moved.x).toBeCloseTo(bounds.x + bounds.width / 3, 10)
  })
})
