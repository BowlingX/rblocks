import type { CameraFrame } from '@rblocks/core/ui/canvas'

import { FRAME_LABEL_SPACE } from '@rblocks/core/internal/editor/overlays/frame-label.js'
import { expect, it } from 'vitest'

import {
  fitTarget,
  fitView,
  MIN_ZOOM,
  resetView,
  revealView,
  VIEW_MARGIN,
} from './camera-views.js'

const canvasRect = {
  left: 0,
  top: 0,
  right: 800,
  bottom: 600,
  width: 800,
  height: 600,
}

const UNSCALED = { x: 0, y: 0, scale: 1 }

function view(camera = UNSCALED): CameraFrame {
  return {
    canvasRect,
    insets: { top: 40, right: 0, bottom: 0, left: 100 },
    camera,
  }
}

const desktop = { x: 0, y: 0, width: 1024, height: 3000 }
const mobile = { x: 1144, y: 200, width: 375, height: 812 }

it('fits the primary frame, else every frame, and nothing without frames', () => {
  expect(
    fitTarget([
      { role: 'secondary', rect: mobile },
      { role: 'primary', rect: desktop },
    ]),
  ).toBe(desktop)
  expect(
    fitTarget([
      { role: 'secondary', rect: desktop },
      { role: 'secondary', rect: mobile },
    ]),
  ).toEqual({ x: 0, y: 0, width: 1519, height: 3000 })
  expect(fitTarget([])).toBeNull()
})

it('fits the width of the safe area without a margin, its top below the frame labels', () => {
  const fit = fitView(view(), desktop)
  expect(fit.scale).toBeCloseTo(700 / 1024)
  expect(fit.x).toBeCloseTo(100)
  expect(fit.y).toBeCloseTo(40 + FRAME_LABEL_SPACE)
})

it('keeps the target at the insets wherever it sits in the world', () => {
  const target = { x: 200, y: 100, width: 6000, height: 3000 }
  const fit = fitView(view(), target)
  expect(fit.scale).toBeCloseTo(700 / 6000)
  expect(fit.x + target.x * fit.scale).toBeCloseTo(100)
  expect(fit.y + target.y * fit.scale).toBeCloseTo(40 + FRAME_LABEL_SPACE)
})

it('never fits below the smallest zoom or above 100%, centering what fits at 100%', () => {
  expect(
    fitView(view(), { x: 0, y: 0, width: 100_000, height: 10 }).scale,
  ).toBe(MIN_ZOOM)
  expect(fitView(view(), { x: 0, y: 0, width: 100, height: 10 })).toEqual({
    x: 100 + (700 - 100) / 2,
    y: 40 + FRAME_LABEL_SPACE,
    scale: 1,
  })
})

it('resets to 100% with the frame centered and its top below the insets', () => {
  const reset = resetView(view({ x: -300, y: 20, scale: 0.4 }), {
    x: 0,
    y: 0,
    width: 375,
    height: 812,
  })
  expect(reset).toEqual({
    x: 100 + (700 - 375) / 2,
    y: 40 + VIEW_MARGIN,
    scale: 1,
  })
})

it('pans the least to reveal one of the rects, keeps the camera when one shows and has nothing without rects', () => {
  const camera = { x: 0, y: 0, scale: 0.5 }
  const far = { left: 2000, top: 100, width: 100, height: 100 }
  const near = { left: 900, top: 100, width: 100, height: 100 }
  expect(revealView(view(camera), [far, near])).toEqual({
    x: -200,
    y: 0,
    scale: 0.5,
  })
  const visible = { left: 200, top: 100, width: 100, height: 100 }
  expect(revealView(view(camera), [far, visible])).toBe(camera)
  expect(revealView(view(camera), [])).toBeNull()
})
