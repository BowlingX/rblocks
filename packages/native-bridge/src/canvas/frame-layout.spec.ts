import { expect, it } from 'vitest'

import {
  boundsOf,
  FRAME_GAP,
  initialOrigins,
  inPrimaryFrame,
} from './frame-layout.js'

it('places frames side by side in render order with their tops aligned', () => {
  expect(
    initialOrigins([
      { id: 'desktop', width: 1024 },
      { id: 'mobile', width: 375 },
    ]),
  ).toEqual({
    desktop: { x: 0, y: 0 },
    mobile: { x: 1024 + FRAME_GAP, y: 0 },
  })
})

it('bounds rects, and nothing without rects', () => {
  expect(
    boundsOf([
      { x: 0, y: 10, width: 100, height: 50 },
      { x: 150, y: -20, width: 50, height: 40 },
    ]),
  ).toEqual({ x: 0, y: -20, width: 200, height: 80 })
  expect(boundsOf([])).toBeNull()
})

it('keeps the rects in the primary frame, else every rect', () => {
  const frames = [
    { id: 'desktop', role: 'primary' as const },
    { id: 'mobile', role: 'secondary' as const },
  ]
  const desktop = {
    frameId: 'desktop',
    rect: { x: 0, y: 900, width: 1, height: 1 },
  }
  const mobile = {
    frameId: 'mobile',
    rect: { x: 1144, y: 10, width: 1, height: 1 },
  }
  expect(inPrimaryFrame(frames, [mobile, desktop])).toEqual([desktop])
  expect(inPrimaryFrame(frames, [mobile])).toEqual([mobile])
  expect(inPrimaryFrame([frames[1]!], [mobile, desktop])).toEqual([
    mobile,
    desktop,
  ])
})

it('passes over a primary rect without an area, where the node is hidden', () => {
  const frames = [
    { id: 'desktop', role: 'primary' as const },
    { id: 'mobile', role: 'secondary' as const },
  ]
  const hidden = {
    frameId: 'desktop',
    rect: { x: 0, y: 0, width: 0, height: 0 },
  }
  const mobile = {
    frameId: 'mobile',
    rect: { x: 1144, y: 10, width: 300, height: 40 },
  }
  expect(inPrimaryFrame(frames, [hidden, mobile])).toEqual([mobile])
  expect(inPrimaryFrame(frames, [hidden])).toEqual([hidden])
})
