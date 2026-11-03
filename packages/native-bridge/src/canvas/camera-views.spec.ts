import type { CameraFrame } from '@rblocks/core/ui/canvas'

import { expect, it } from 'vitest'

import {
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

it('fits the frames across the safe area with a margin on screen, tops in view', () => {
  const bounds = { x: 0, y: 0, width: 1304, height: 3000 }
  const fit = fitView(view(), bounds)
  expect(fit.scale).toBeCloseTo((700 - 2 * VIEW_MARGIN) / 1304)
  expect(fit.y).toBeCloseTo(40 + VIEW_MARGIN)
  expect(fit.x).toBeCloseTo(100 + VIEW_MARGIN)
})

it('keeps the margin on screen at a small zoom', () => {
  const bounds = { x: 200, y: 100, width: 6000, height: 3000 }
  const fit = fitView(view(), bounds)
  expect(fit.scale).toBeLessThan(0.25)
  expect(fit.y + bounds.y * fit.scale).toBeCloseTo(40 + VIEW_MARGIN)
  expect(fit.x + bounds.x * fit.scale).toBeCloseTo(100 + VIEW_MARGIN)
})

it('never fits below the smallest zoom or above 100%', () => {
  expect(
    fitView(view(), { x: 0, y: 0, width: 100_000, height: 10 }).scale,
  ).toBe(MIN_ZOOM)
  expect(fitView(view(), { x: 0, y: 0, width: 100, height: 10 }).scale).toBe(1)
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
