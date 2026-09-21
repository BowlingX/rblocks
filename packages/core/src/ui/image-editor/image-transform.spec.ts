import { describe, expect, it } from 'vitest'

import { type Anchor, ANCHORS } from '#cms/assets/anchor.js'

import type { ImageTransform, Orientation } from './image-transform.js'

import {
  DEFAULT_IMAGE_TRANSFORM,
  anchorDisplayToSource,
  anchorSourceToDisplay,
  anchorsForControl,
  canonicalOrientation,
  clampPointToRect,
  displayOrientation,
  displaySize,
  flipTransform,
  focalPointInOutput,
  nextTurns,
  normalizePoint,
  normalizeRect,
  oppositeAnchor,
  outputSize,
  pointDisplayToSource,
  pointSourceToDisplay,
  rectDisplayToSource,
  rectSourceToDisplay,
  rotateTransform,
  visualOrientation,
} from './image-transform.js'

const ORIENTATIONS: Orientation[] = [
  { rotate: 0, flipH: false, flipV: false },
  { rotate: 90, flipH: false, flipV: false },
  { rotate: 180, flipH: false, flipV: false },
  { rotate: 270, flipH: false, flipV: false },
  { rotate: 0, flipH: true, flipV: false },
  { rotate: 90, flipH: true, flipV: false },
  { rotate: 0, flipH: false, flipV: true },
  { rotate: 90, flipH: false, flipV: true },
]

const PROBES = [
  { x: 0, y: 0 },
  { x: 1, y: 1 },
  { x: 0.25, y: 0.75 },
  { x: 0.5, y: 0.5 },
]

function transform(overrides: Partial<ImageTransform> = {}) {
  return { ...DEFAULT_IMAGE_TRANSFORM, ...overrides }
}

describe('pointSourceToDisplay', () => {
  it('maps the source top-left corner for every orientation', () => {
    const origin = { x: 0, y: 0 }
    expect(pointSourceToDisplay(origin, ORIENTATIONS[0]!)).toEqual({
      x: 0,
      y: 0,
    })
    expect(pointSourceToDisplay(origin, ORIENTATIONS[1]!)).toEqual({
      x: 1,
      y: 0,
    })
    expect(pointSourceToDisplay(origin, ORIENTATIONS[2]!)).toEqual({
      x: 1,
      y: 1,
    })
    expect(pointSourceToDisplay(origin, ORIENTATIONS[3]!)).toEqual({
      x: 0,
      y: 1,
    })
    expect(pointSourceToDisplay(origin, ORIENTATIONS[4]!)).toEqual({
      x: 1,
      y: 0,
    })
    expect(pointSourceToDisplay(origin, ORIENTATIONS[6]!)).toEqual({
      x: 0,
      y: 1,
    })
  })

  it('round-trips through pointDisplayToSource for every orientation', () => {
    for (const orientation of ORIENTATIONS) {
      for (const probe of PROBES) {
        expect(
          pointDisplayToSource(
            pointSourceToDisplay(probe, orientation),
            orientation,
          ),
        ).toEqual(probe)
      }
    }
  })

  it('is the identity for the default orientation', () => {
    expect(pointSourceToDisplay({ x: 0.3, y: 0.8 }, ORIENTATIONS[0]!)).toEqual({
      x: 0.3,
      y: 0.8,
    })
  })

  it('treats a double mirror as a half turn', () => {
    const doubled = { rotate: 0, flipH: true, flipV: true } as const
    const halfTurn = { rotate: 180, flipH: false, flipV: false } as const
    for (const probe of PROBES) {
      expect(pointSourceToDisplay(probe, doubled)).toEqual(
        pointSourceToDisplay(probe, halfTurn),
      )
    }
  })

  it('composes two quarter turns into a half turn', () => {
    const quarter = { rotate: 90, flipH: false, flipV: false } as const
    const half = { rotate: 180, flipH: false, flipV: false } as const
    for (const probe of PROBES) {
      expect(
        pointSourceToDisplay(pointSourceToDisplay(probe, quarter), quarter),
      ).toEqual(pointSourceToDisplay(probe, half))
    }
  })
})

describe('rectSourceToDisplay', () => {
  const rect = { x: 0.1, y: 0.2, width: 0.3, height: 0.4 }

  it('swaps width and height on a quarter turn', () => {
    expect(normalizeRect(rectSourceToDisplay(rect, ORIENTATIONS[1]!))).toEqual({
      x: 0.4,
      y: 0.1,
      width: 0.4,
      height: 0.3,
    })
  })

  it('keeps every mapped rect inside the unit square', () => {
    for (const orientation of ORIENTATIONS) {
      const mapped = rectSourceToDisplay(rect, orientation)
      expect(mapped.x).toBeGreaterThanOrEqual(0)
      expect(mapped.y).toBeGreaterThanOrEqual(0)
      expect(mapped.x + mapped.width).toBeLessThanOrEqual(1)
      expect(mapped.y + mapped.height).toBeLessThanOrEqual(1)
    }
  })

  it('round-trips for every orientation', () => {
    for (const orientation of ORIENTATIONS) {
      const roundTripped = rectDisplayToSource(
        rectSourceToDisplay(rect, orientation),
        orientation,
      )
      expect(roundTripped.x).toBeCloseTo(rect.x, 10)
      expect(roundTripped.y).toBeCloseTo(rect.y, 10)
      expect(roundTripped.width).toBeCloseTo(rect.width, 10)
      expect(roundTripped.height).toBeCloseTo(rect.height, 10)
    }
  })

  it('maps the full rect onto itself', () => {
    const full = { x: 0, y: 0, width: 1, height: 1 }
    for (const orientation of ORIENTATIONS) {
      expect(rectSourceToDisplay(full, orientation)).toEqual(full)
    }
  })
})

describe('anchorSourceToDisplay', () => {
  it('rotates anchors clockwise on a quarter turn', () => {
    const quarter = ORIENTATIONS[1]!
    expect(anchorSourceToDisplay('nw', quarter)).toBe('ne')
    expect(anchorSourceToDisplay('ne', quarter)).toBe('se')
    expect(anchorSourceToDisplay('se', quarter)).toBe('sw')
    expect(anchorSourceToDisplay('sw', quarter)).toBe('nw')
    expect(anchorSourceToDisplay('n', quarter)).toBe('e')
    expect(anchorSourceToDisplay('e', quarter)).toBe('s')
  })

  it('mirrors anchors horizontally on flipH', () => {
    const mirrored = ORIENTATIONS[4]!
    expect(anchorSourceToDisplay('nw', mirrored)).toBe('ne')
    expect(anchorSourceToDisplay('w', mirrored)).toBe('e')
    expect(anchorSourceToDisplay('n', mirrored)).toBe('n')
  })

  it('round-trips every anchor in every orientation', () => {
    for (const orientation of ORIENTATIONS) {
      for (const anchor of ANCHORS) {
        expect(
          anchorDisplayToSource(
            anchorSourceToDisplay(anchor, orientation),
            orientation,
          ),
        ).toBe(anchor)
      }
    }
  })

  it('pairs opposite anchors', () => {
    const pairs: [Anchor, Anchor][] = [
      ['nw', 'se'],
      ['n', 's'],
      ['ne', 'sw'],
      ['e', 'w'],
    ]
    for (const [from, to] of pairs) {
      expect(oppositeAnchor(from)).toBe(to)
      expect(oppositeAnchor(to)).toBe(from)
    }
  })
})

describe('anchorsForControl', () => {
  it('keeps a stable identity so the handles can memoize', () => {
    expect(anchorsForControl(null)).toBe(anchorsForControl(null))
    expect(anchorsForControl('width')).toBe(anchorsForControl('width'))
    expect(anchorsForControl(null)).toEqual([])
  })
})

describe('displaySize', () => {
  const intrinsic = { width: 4000, height: 3000 }

  it('swaps dimensions for quarter turns only', () => {
    expect(displaySize(intrinsic, 0)).toEqual({ width: 4000, height: 3000 })
    expect(displaySize(intrinsic, 180)).toEqual({ width: 4000, height: 3000 })
    expect(displaySize(intrinsic, 90)).toEqual({ width: 3000, height: 4000 })
    expect(displaySize(intrinsic, 270)).toEqual({ width: 3000, height: 4000 })
  })
})

describe('nextTurns', () => {
  it('takes the shortest way round', () => {
    expect(nextTurns(0, 270)).toBe(-1)
    expect(nextTurns(3, 0)).toBe(4)
    expect(nextTurns(0, 90)).toBe(1)
    expect(nextTurns(1, 90)).toBe(1)
    expect(nextTurns(0, 180)).toBe(2)
  })
})

describe('canonicalOrientation', () => {
  it('round-trips every visual orientation', () => {
    for (const turns of [-1, 0, 1, 2, 3, 4]) {
      for (const mirrorX of [false, true]) {
        for (const mirrorY of [false, true]) {
          const visual = { turns, mirrorX, mirrorY }
          expect(
            visualOrientation(canonicalOrientation(visual), turns),
          ).toEqual(visual)
        }
      }
    }
  })

  it('negates the rotation for a single display mirror', () => {
    expect(
      canonicalOrientation({ turns: 1, mirrorX: true, mirrorY: false }),
    ).toEqual({ rotate: 270, flipH: true, flipV: false })
  })

  it('keeps both flags and the rotation for a double mirror', () => {
    expect(
      canonicalOrientation({ turns: 1, mirrorX: true, mirrorY: true }),
    ).toEqual({ rotate: 90, flipH: true, flipV: true })
  })
})

describe('displayOrientation', () => {
  it('keeps the rotation when the source is unmirrored or doubly mirrored', () => {
    for (const rotate of [0, 90, 180, 270] as const) {
      for (const [flipH, flipV] of [
        [false, false],
        [true, true],
      ] as const) {
        expect(displayOrientation({ rotate, flipH, flipV })).toEqual({
          rotate,
          flipH,
          flipV,
        })
      }
    }
  })

  it('negates the rotation for a single source mirror', () => {
    for (const [rotate, expected] of [
      [0, 0],
      [90, 270],
      [180, 180],
      [270, 90],
    ] as const) {
      expect(displayOrientation({ rotate, flipH: true, flipV: false })).toEqual(
        { rotate: expected, flipH: true, flipV: false },
      )
      expect(displayOrientation({ rotate, flipH: false, flipV: true })).toEqual(
        { rotate: expected, flipH: false, flipV: true },
      )
    }
  })

  it('agrees with the turn count visualOrientation reports', () => {
    for (const orientation of ORIENTATIONS) {
      expect(visualOrientation(orientation, 0)).toEqual({
        turns: nextTurns(0, displayOrientation(orientation).rotate),
        mirrorX: orientation.flipH,
        mirrorY: orientation.flipV,
      })
    }
  })
})

describe('rotateTransform', () => {
  const value = transform({
    crop: { x: 0.1, y: 0.2, width: 0.3, height: 0.4 },
    focalPoint: { x: 0.25, y: 0.75 },
  })

  it('restores the exact value after four turns', () => {
    let turned = value
    for (let index = 0; index < 4; index += 1) {
      turned = rotateTransform(turned, 1)
    }
    expect(turned).toEqual(value)
  })

  it('steps through every quarter turn', () => {
    let turned = value
    const seen = []
    for (let index = 0; index < 4; index += 1) {
      turned = rotateTransform(turned, 1)
      seen.push(turned.rotate)
    }
    expect(seen).toEqual([90, 180, 270, 0])
  })

  it('never touches the crop or the focal point', () => {
    const turned = rotateTransform(value, 1)
    expect(turned.crop).toEqual(value.crop)
    expect(turned.focalPoint).toEqual(value.focalPoint)
  })
})

describe('flipTransform', () => {
  it('is its own inverse on each axis', () => {
    const value = transform({ rotate: 90 })
    expect(flipTransform(flipTransform(value, 'x'), 'x')).toEqual(value)
    expect(flipTransform(flipTransform(value, 'y'), 'y')).toEqual(value)
  })

  it('negates the rotation when mirroring a quarter-turned image', () => {
    const flipped = flipTransform(transform({ rotate: 90 }), 'x')
    expect(flipped.rotate).toBe(270)
    expect(flipped.flipH).toBe(true)
    expect(flipped.flipV).toBe(false)
  })

  it('leaves the crop and focal point alone', () => {
    const value = transform({
      crop: { x: 0.1, y: 0.2, width: 0.3, height: 0.4 },
      focalPoint: { x: 0.25, y: 0.75 },
    })
    const flipped = flipTransform(value, 'x')
    expect(flipped.crop).toEqual(value.crop)
    expect(flipped.focalPoint).toEqual(value.focalPoint)
  })
})

describe('focalPointInOutput', () => {
  const crop = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 }

  it('returns the crop-relative fraction with no rotation', () => {
    expect(focalPointInOutput(transform({ crop }))).toEqual({
      x: 0.5,
      y: 0.5,
    })
    expect(
      focalPointInOutput(
        transform({ crop, focalPoint: { x: 0.375, y: 0.375 } }),
      ),
    ).toEqual({ x: 0.25, y: 0.25 })
  })

  it('applies the orientation to the crop-relative point', () => {
    expect(
      focalPointInOutput(
        transform({ crop, focalPoint: { x: 0.375, y: 0.375 }, rotate: 90 }),
      ),
    ).toEqual({ x: 0.75, y: 0.25 })
  })

  it('clamps a focal point outside the crop onto its edge', () => {
    expect(
      focalPointInOutput(
        transform({
          crop: { x: 0, y: 0, width: 0.5, height: 0.5 },
          focalPoint: { x: 0.9, y: 0.9 },
        }),
      ),
    ).toEqual({ x: 1, y: 1 })
  })

  it('falls back to the centre for a zero-area crop', () => {
    expect(
      focalPointInOutput(
        transform({ crop: { x: 0, y: 0, width: 0, height: 0 } }),
      ),
    ).toEqual({ x: 0.5, y: 0.5 })
  })
})

describe('outputSize', () => {
  it('multiplies by the crop and swaps on a quarter turn', () => {
    expect(
      outputSize(
        transform({ crop: { x: 0, y: 0, width: 0.5, height: 1 }, rotate: 90 }),
        { width: 4000, height: 3000 },
      ),
    ).toEqual({ width: 3000, height: 2000 })
  })

  it('returns the intrinsic size for an untouched transform', () => {
    expect(outputSize(transform(), { width: 4000, height: 3000 })).toEqual({
      width: 4000,
      height: 3000,
    })
  })
})

describe('normalizeRect', () => {
  it('pulls an overflowing rect back inside the bounds', () => {
    expect(normalizeRect({ x: 0.9, y: 0, width: 0.3, height: 0.2 })).toEqual({
      x: 0.7,
      y: 0,
      width: 0.3,
      height: 0.2,
    })
  })
})

describe('clampPointToRect', () => {
  it('keeps a point inside the rect', () => {
    const rect = { x: 0.2, y: 0.2, width: 0.4, height: 0.4 }
    expect(normalizePoint(clampPointToRect({ x: 0.9, y: 0.1 }, rect))).toEqual({
      x: 0.6,
      y: 0.2,
    })
  })
})
