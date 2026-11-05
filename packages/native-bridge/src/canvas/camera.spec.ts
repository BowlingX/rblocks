import { expect, it } from 'vitest'

import { cameraOf, transformOf } from './camera.js'

it('turns the world point at the top left into the CSS transform and back', () => {
  const camera = { x: 100, y: -50, scale: 2 }
  expect(transformOf(camera, 1)).toEqual({ x: -200, y: 100, scale: 2 })
  expect(cameraOf(transformOf(camera, 1), 1)).toEqual(camera)
  expect(transformOf({ x: 0, y: 0, scale: 1 }, 1)).toEqual({
    x: 0,
    y: 0,
    scale: 1,
  })
  expect(Object.is(cameraOf({ x: 0, y: 0, scale: 3 }, 1).x, 0)).toBe(true)
})

it('scales the CSS transform up on a page scaled down, so the world shows as large', () => {
  const camera = { x: 100, y: -50, scale: 0.2 }
  expect(transformOf(camera, 0.25)).toEqual({ x: -80, y: 40, scale: 0.8 })
  expect(cameraOf(transformOf(camera, 0.25), 0.25)).toEqual(camera)
})
