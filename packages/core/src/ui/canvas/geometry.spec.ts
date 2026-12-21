import { describe, expect, it } from 'vitest'

import {
  type CameraFrame,
  centerOnBox,
  centerOnRect,
  fitBoxTransform,
  fitWidthTransform,
  mixTransforms,
  nearestDelta,
  nearestPan,
  resetViewTransform,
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
  const options = {
    canvasRect: { left: 0, top: 0, width: 1000, height: 800 } as DOMRect,
    insets: { top: 100, right: 200, bottom: 0, left: 200 },
    content: { x: 0, y: 0, width: 1500, height: 2000 },
    base: { x: 0, y: 0, scale: 1 },
    minZoom: 0.1,
  }

  it('zooms a large target to fit with its top at the top of the safe area', () => {
    const target = { x: 100, y: 300, width: 1200, height: 400 }
    expect(revealStartTransform({ ...options, target })).toEqual({
      x: 200,
      y: -50,
      scale: 0.5,
    })
  })

  it('never zooms past 100%', () => {
    const target = { x: 100, y: 300, width: 300, height: 100 }
    expect(revealStartTransform({ ...options, target })).toMatchObject({
      y: -200,
      scale: 1,
    })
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

const frame: CameraFrame = {
  canvasRect: {
    left: 0,
    top: 0,
    right: 1000,
    bottom: 800,
    width: 1000,
    height: 800,
  },
  insets: { top: 100, right: 0, bottom: 0, left: 200 },
  camera: { x: 0, y: 0, scale: 1 },
}
const zoom = { minZoom: 0.1, maxZoom: 4 }

describe('centerOnBox', () => {
  it('centers a canvas box in the safe area at the given scale', () => {
    const box = { x: 100, y: 100, width: 200, height: 100 }
    expect(centerOnBox(frame, box, 2)).toEqual({ x: 200, y: 150, scale: 2 })
  })
})

describe('centerOnRect', () => {
  it('centers a client rect, mapped through the current camera', () => {
    const moved = { ...frame, camera: { x: 50, y: 20, scale: 2 } }
    const rect = { left: 250, top: 220, width: 400, height: 200 }
    expect(centerOnRect(moved, rect, 2)).toEqual({ x: 200, y: 150, scale: 2 })
  })
})

describe('fitBoxTransform', () => {
  it('zooms a box to fit the safe area with padding and centers it', () => {
    const box = { x: 0, y: 0, width: 1400, height: 600 }
    expect(fitBoxTransform(frame, box, zoom)).toEqual({
      x: 250,
      y: 300,
      scale: 0.5,
    })
  })

  it('stops at the maximum zoom for a small box', () => {
    const box = { x: 0, y: 0, width: 100, height: 100 }
    expect(fitBoxTransform(frame, box, zoom)).toEqual({
      x: 400,
      y: 250,
      scale: 4,
    })
  })
})

describe('nearestPan', () => {
  const panned = { ...frame, camera: { x: 10, y: 20, scale: 1 } }

  it('keeps a rect inside the safe area in place', () => {
    const rect = { left: 300, top: 200, width: 100, height: 100 }
    expect(nearestPan(panned, rect)).toBeNull()
  })

  it('pans the least distance to bring a rect into the safe area', () => {
    const rect = { left: 100, top: 200, width: 100, height: 100 }
    expect(nearestPan(panned, rect)).toEqual({ x: 110, y: 20 })
  })
})

describe('resetViewTransform', () => {
  const reset = {
    frame,
    base: { x: 0, y: 0, scale: 1 },
    centerX: true,
    centerY: false,
    ...zoom,
  }

  it('fits the content for fit', () => {
    const content = { x: 0, y: 0, width: 1400, height: 600 }
    expect(
      resetViewTransform({ ...reset, initialView: 'fit', content }),
    ).toEqual({ x: 250, y: 300, scale: 0.5 })
  })

  it('fits the width of the fit target for fit-width', () => {
    const content = { x: 0, y: 0, width: 2000, height: 1000 }
    const fitTarget = { x: 100, y: 0, width: 400, height: 1000 }
    expect(
      resetViewTransform({
        ...reset,
        initialView: 'fit-width',
        content,
        fitTarget,
      }),
    ).toEqual({ x: 300, y: 100, scale: 1 })
  })

  it('centers the content at the base camera without an initial view', () => {
    const content = { x: 0, y: 0, width: 400, height: 300 }
    expect(
      resetViewTransform({ ...reset, initialView: undefined, content }),
    ).toEqual({ x: 400, y: 100, scale: 1 })
  })
})

describe('mixTransforms', () => {
  const from = { x: 0, y: 0, scale: 1 }

  it('pans evenly at the same zoom', () => {
    expect(mixTransforms(from, { x: 100, y: 40, scale: 1 }, 0.25)).toEqual({
      x: 25,
      y: 10,
      scale: 1,
    })
  })

  it('pans evenly when the zoom differs only by rounding', () => {
    const to = { x: 100, y: 0, scale: 0.6 + 1.1e-16 }
    const middle = mixTransforms({ x: 0, y: 0, scale: 0.6 }, to, 0.25)
    expect(middle.x).toBeCloseTo(25)
  })

  it('keeps the point both cameras share in place while zooming', () => {
    const to = { x: -300, y: -300, scale: 4 }
    const middle = mixTransforms(from, to, 0.5)
    expect(middle.scale).toBeCloseTo(2)
    expect(middle.x + 100 * middle.scale).toBeCloseTo(100)
    expect(mixTransforms(from, to, 1)).toEqual(to)
  })
})
