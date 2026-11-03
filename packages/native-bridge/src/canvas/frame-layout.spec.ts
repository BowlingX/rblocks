import { expect, it } from 'vitest'

import { boundsOf, FRAME_GAP, initialOrigins } from './frame-layout.js'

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
